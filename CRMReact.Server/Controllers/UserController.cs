using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Users.Entities;
using CRMReact.DTOs;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class UserController(
        IUnitOfWork unitOfWork,
        IMapper mapper,
        IPasswordHasher<User> passwordHasher,
        ITotpService? totpService = null,
        IDataProtectionProvider? dataProtectionProvider = null)
        : AppController<User, UserDTO>(unitOfWork, unitOfWork.Users, mapper)
    {
        private const string TotpIssuer = "Personal CRM";
        private readonly ITotpService _totpService = totpService ?? new TotpService();
        private readonly IDataProtectionProvider _dataProtectionProvider = dataProtectionProvider ?? new EphemeralDataProtectionProvider();

        private IDataProtector SecretProtector => _dataProtectionProvider.CreateProtector("CRMReact.TwoFactor.Secret.v1");
        private ITimeLimitedDataProtector LoginChallengeProtector => _dataProtectionProvider.CreateProtector("CRMReact.TwoFactor.LoginChallenge.v1").ToTimeLimitedDataProtector();
        private ITimeLimitedDataProtector SetupTokenProtector => _dataProtectionProvider.CreateProtector("CRMReact.TwoFactor.SetupToken.v1").ToTimeLimitedDataProtector();

        public class LoginRequest
        {
            public string? Name { get; set; }
            public string? Password { get; set; }
        }

        public class VerifyTwoFactorRequest
        {
            public string TwoFactorToken { get; set; } = string.Empty;
            public string Code { get; set; } = string.Empty;
        }

        public class EnableTwoFactorRequest
        {
            public string SetupToken { get; set; } = string.Empty;
            public string Code { get; set; } = string.Empty;
        }

        public class DisableTwoFactorRequest
        {
            public string CurrentPassword { get; set; } = string.Empty;
            public string Code { get; set; } = string.Empty;
        }

        public class RegenerateRecoveryCodesRequest
        {
            public string CurrentPassword { get; set; } = string.Empty;
        }

        public class ChangePasswordRequest
        {
            public string CurrentPassword { get; set; } = string.Empty;
            public string NewPassword { get; set; } = string.Empty;
        }

        public class UpdateProfileRequest
        {
            public string Name { get; set; } = string.Empty;
            public string? Email { get; set; }
        }

        private record SetupTokenPayload(Guid UserId, string Secret);

        [HttpPost("Login")]
        [AllowAnonymous]
        public async Task<ActionResult> Login([FromBody] LoginRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Password))
            {
                return Unauthorized("Invalid credentials");
            }

            var user = Repository.FindByExpression(x => x.Name == request.Name).FirstOrDefault();
            if (user == null || string.IsNullOrEmpty(user.Password))
            {
                await RecordLoginAttemptAsync(null, request.Name.Trim(), "Password", succeeded: false);
                return Unauthorized("Invalid credentials");
            }

            if (!user.IsActive)
            {
                await RecordLoginAttemptAsync(user.Id, user.Name, "Password", succeeded: false);
                return Unauthorized("User account is inactive.");
            }

            if (!await VerifyAndUpgradePasswordAsync(user, request.Password))
            {
                await RecordLoginAttemptAsync(user.Id, user.Name, "Password", succeeded: false);
                return Unauthorized("Invalid credentials");
            }

            if (user.TwoFactorEnabled && !string.IsNullOrWhiteSpace(user.TwoFactorSecret))
            {
                var twoFactorToken = LoginChallengeProtector.Protect(user.Id.ToString(), TimeSpan.FromMinutes(5));
                return Ok(new
                {
                    requiresTwoFactor = true,
                    twoFactorToken,
                    name = user.Name
                });
            }

            var userDto = Mapper.Map<UserDTO>(user);
            await RecordLoginAttemptAsync(user.Id, user.Name, "Password", succeeded: true);
            await SignInUserAsync(user);
            return Ok(userDto);
        }

        [HttpPost("verify-2fa")]
        [AllowAnonymous]
        public async Task<ActionResult> VerifyTwoFactor([FromBody] VerifyTwoFactorRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.TwoFactorToken) || string.IsNullOrWhiteSpace(request.Code))
            {
                return Unauthorized("Verification code is required.");
            }

            string userIdStr;
            try
            {
                userIdStr = LoginChallengeProtector.Unprotect(request.TwoFactorToken);
            }
            catch (CryptographicException)
            {
                return Unauthorized("Two-factor session expired. Please sign in again.");
            }

            if (!Guid.TryParse(userIdStr, out var userId))
            {
                return Unauthorized("Invalid two-factor session.");
            }

            var user = await Repository.GetByIdAsync(userId);
            if (user == null || !user.IsActive || !user.TwoFactorEnabled || string.IsNullOrWhiteSpace(user.TwoFactorSecret))
            {
                return Unauthorized("Two-factor authentication is not available for this account.");
            }

            var (verified, authMethod) = await VerifyUserTwoFactorCodeWithMethodAsync(user, request.Code, consumeRecoveryCode: true, enforceReplayProtection: true);
            if (!verified)
            {
                await RecordLoginAttemptAsync(user.Id, user.Name, "Password+TOTP", succeeded: false);
                return Unauthorized("Invalid verification or recovery code.");
            }

            var userDto = Mapper.Map<UserDTO>(user);
            await RecordLoginAttemptAsync(user.Id, user.Name, authMethod, succeeded: true);
            await SignInUserAsync(user);
            return Ok(userDto);
        }

        [Authorize]
        [HttpGet("2fa/status")]
        public async Task<ActionResult> GetTwoFactorStatus()
        {
            var user = await GetCurrentUserAsync();
            if (user == null)
            {
                return NotFound("Current user not found.");
            }

            var recoveryHashes = DeserializeRecoveryCodes(user.TwoFactorRecoveryCodes);
            return Ok(new
            {
                enabled = user.TwoFactorEnabled,
                remainingRecoveryCodes = user.TwoFactorEnabled ? recoveryHashes.Count : 0
            });
        }

        [Authorize]
        [HttpPost("2fa/setup")]
        public async Task<ActionResult> SetupTwoFactor()
        {
            var user = await GetCurrentUserAsync();
            if (user == null)
            {
                return NotFound("Current user not found.");
            }

            var secret = _totpService.GenerateSecretKey();
            var accountLabel = !string.IsNullOrWhiteSpace(user.Email) ? user.Email : user.Name;
            var otpauthUri = _totpService.BuildOtpAuthUri(TotpIssuer, accountLabel, secret);
            var payload = JsonSerializer.Serialize(new SetupTokenPayload(user.Id, secret));
            var setupToken = SetupTokenProtector.Protect(payload, TimeSpan.FromMinutes(15));

            return Ok(new
            {
                setupToken,
                manualEntryKey = secret,
                formattedKey = _totpService.FormatManualKey(secret),
                otpauthUri,
                issuer = TotpIssuer
            });
        }

        [Authorize]
        [HttpPost("2fa/enable")]
        public async Task<ActionResult> EnableTwoFactor([FromBody] EnableTwoFactorRequest request)
        {
            var user = await GetCurrentUserAsync();
            if (user == null)
            {
                return NotFound("Current user not found.");
            }

            if (string.IsNullOrWhiteSpace(request.SetupToken) || string.IsNullOrWhiteSpace(request.Code))
            {
                return BadRequest("Setup token and 6-digit verification code are required.");
            }

            SetupTokenPayload? payload;
            try
            {
                var json = SetupTokenProtector.Unprotect(request.SetupToken);
                payload = JsonSerializer.Deserialize<SetupTokenPayload>(json);
            }
            catch (CryptographicException)
            {
                return BadRequest("Setup session expired. Please restart 2FA setup.");
            }

            if (payload == null || payload.UserId != user.Id || string.IsNullOrWhiteSpace(payload.Secret))
            {
                return BadRequest("Invalid 2FA setup token.");
            }

            if (!_totpService.VerifyCode(payload.Secret, request.Code, out var matchedStep))
            {
                return BadRequest("Invalid 6-digit verification code. Check your authenticator app clock and try again.");
            }

            var recoveryCodes = _totpService.GenerateRecoveryCodes(8);
            var hashedRecoveryCodes = recoveryCodes.Select(c => _totpService.HashRecoveryCode(c)).ToList();

            user.TwoFactorSecret = SecretProtector.Protect(payload.Secret);
            user.TwoFactorRecoveryCodes = JsonSerializer.Serialize(hashedRecoveryCodes);
            user.TwoFactorEnabled = true;
            user.LastTotpTimeStep = matchedStep;

            await UnitOfWork.Commit();

            return Ok(new
            {
                enabled = true,
                recoveryCodes
            });
        }

        [Authorize]
        [HttpPost("2fa/disable")]
        public async Task<ActionResult> DisableTwoFactor([FromBody] DisableTwoFactorRequest request)
        {
            var user = await GetCurrentUserAsync();
            if (user == null || string.IsNullOrEmpty(user.Password))
            {
                return NotFound("Current user not found.");
            }

            if (!user.TwoFactorEnabled)
            {
                return BadRequest("Two-factor authentication is not currently enabled.");
            }

            if (string.IsNullOrWhiteSpace(request.CurrentPassword) || !VerifyPasswordOnly(user, request.CurrentPassword))
            {
                return BadRequest("Current password is incorrect.");
            }

            if (string.IsNullOrWhiteSpace(request.Code) || !await VerifyUserTwoFactorCodeAsync(user, request.Code, consumeRecoveryCode: false, enforceReplayProtection: false))
            {
                return BadRequest("Invalid 6-digit verification or recovery code.");
            }

            user.TwoFactorEnabled = false;
            user.TwoFactorSecret = null;
            user.TwoFactorRecoveryCodes = null;
            user.LastTotpTimeStep = null;

            await UnitOfWork.Commit();

            return Ok(new { enabled = false, message = "Two-factor authentication has been disabled." });
        }

        [Authorize]
        [HttpPost("2fa/recovery-codes")]
        public async Task<ActionResult> RegenerateRecoveryCodes([FromBody] RegenerateRecoveryCodesRequest request)
        {
            var user = await GetCurrentUserAsync();
            if (user == null || string.IsNullOrEmpty(user.Password))
            {
                return NotFound("Current user not found.");
            }

            if (!user.TwoFactorEnabled)
            {
                return BadRequest("Enable two-factor authentication before generating recovery codes.");
            }

            if (string.IsNullOrWhiteSpace(request.CurrentPassword) || !VerifyPasswordOnly(user, request.CurrentPassword))
            {
                return BadRequest("Current password is incorrect.");
            }

            var recoveryCodes = _totpService.GenerateRecoveryCodes(8);
            var hashedRecoveryCodes = recoveryCodes.Select(c => _totpService.HashRecoveryCode(c)).ToList();
            user.TwoFactorRecoveryCodes = JsonSerializer.Serialize(hashedRecoveryCodes);

            await UnitOfWork.Commit();

            return Ok(new { recoveryCodes });
        }

        private async Task<bool> VerifyUserTwoFactorCodeAsync(User user, string code, bool consumeRecoveryCode, bool enforceReplayProtection)
        {
            var (verified, _) = await VerifyUserTwoFactorCodeWithMethodAsync(user, code, consumeRecoveryCode, enforceReplayProtection);
            return verified;
        }

        private async Task<(bool Verified, string AuthMethod)> VerifyUserTwoFactorCodeWithMethodAsync(User user, string code, bool consumeRecoveryCode, bool enforceReplayProtection)
        {
            if (!string.IsNullOrWhiteSpace(user.TwoFactorSecret))
            {
                string secret;
                try
                {
                    secret = SecretProtector.Unprotect(user.TwoFactorSecret);
                }
                catch (CryptographicException)
                {
                    return (false, "Password+TOTP");
                }

                if (_totpService.VerifyCode(secret, code, out var matchedStep))
                {
                    if (enforceReplayProtection && user.LastTotpTimeStep.HasValue && matchedStep <= user.LastTotpTimeStep.Value)
                    {
                        return (false, "Password+TOTP");
                    }

                    if (enforceReplayProtection)
                    {
                        user.LastTotpTimeStep = matchedStep;
                        await UnitOfWork.Commit();
                    }
                    return (true, "Password+TOTP");
                }
            }

            var recoveryHashes = DeserializeRecoveryCodes(user.TwoFactorRecoveryCodes);
            for (int i = 0; i < recoveryHashes.Count; i++)
            {
                if (_totpService.VerifyRecoveryCode(recoveryHashes[i], code))
                {
                    if (consumeRecoveryCode)
                    {
                        recoveryHashes.RemoveAt(i);
                        user.TwoFactorRecoveryCodes = JsonSerializer.Serialize(recoveryHashes);
                        await UnitOfWork.Commit();
                    }
                    return (true, "Password+RecoveryCode");
                }
            }

            return (false, "Password+TOTP");
        }

        private async Task RecordLoginAttemptAsync(Guid? userId, string username, string authMethod, bool succeeded)
        {
            try
            {
                var ip = HttpContext?.Connection?.RemoteIpAddress?.ToString();
                var ua = HttpContext?.Request?.Headers.UserAgent.ToString();
                if (!string.IsNullOrEmpty(ua) && ua.Length > 400) ua = ua[..400];

                UnitOfWork.LoginHistories.Add(new LoginHistory
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    Username = username.Length > 150 ? username[..150] : username,
                    IpAddress = ip,
                    UserAgent = ua,
                    AuthMethod = authMethod,
                    Succeeded = succeeded
                });
                await UnitOfWork.Commit();
            }
            catch
            {
                // Login history logging should never break authentication
            }
        }

        private static List<string> DeserializeRecoveryCodes(string? json)
        {
            if (string.IsNullOrWhiteSpace(json)) return new List<string>();
            try
            {
                return JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();
            }
            catch (JsonException)
            {
                return new List<string>();
            }
        }

        private async Task<User?> GetCurrentUserAsync()
        {
            var userIdStr = User?.FindFirstValue(ClaimTypes.NameIdentifier);
            User? user = null;
            if (Guid.TryParse(userIdStr, out var userGuid))
            {
                user = await Repository.GetByIdAsync(userGuid);
            }
            if (user == null && !string.IsNullOrEmpty(User?.Identity?.Name))
            {
                user = Repository.FindByExpression(u => u.Name == User.Identity.Name).FirstOrDefault();
            }
            return user;
        }

        private bool VerifyPasswordOnly(User user, string rawPassword)
        {
            if (string.IsNullOrEmpty(user.Password)) return false;
            try
            {
                var result = passwordHasher.VerifyHashedPassword(user, user.Password, rawPassword);
                return result != PasswordVerificationResult.Failed;
            }
            catch (FormatException)
            {
                return user.Password == rawPassword;
            }
        }

        private async Task<bool> VerifyAndUpgradePasswordAsync(User user, string rawPassword)
        {
            if (string.IsNullOrEmpty(user.Password)) return false;

            PasswordVerificationResult verificationResult;
            try
            {
                verificationResult = passwordHasher.VerifyHashedPassword(user, user.Password, rawPassword);
            }
            catch (FormatException)
            {
                verificationResult = PasswordVerificationResult.Failed;
            }

            // Transparent upgrade for legacy plain text passwords (e.g. initial seeded admin)
            if (verificationResult == PasswordVerificationResult.Failed && user.Password == rawPassword)
            {
                user.Password = passwordHasher.HashPassword(user, rawPassword);
                await UnitOfWork.Commit();
                verificationResult = PasswordVerificationResult.Success;
            }

            if (verificationResult == PasswordVerificationResult.Failed)
            {
                return false;
            }

            if (verificationResult == PasswordVerificationResult.SuccessRehashNeeded)
            {
                user.Password = passwordHasher.HashPassword(user, rawPassword);
                await UnitOfWork.Commit();
            }

            return true;
        }

        private async Task SignInUserAsync(User user)
        {
            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.Name),
                new Claim(ClaimTypes.Email, user.Email ?? string.Empty),
                new Claim(ClaimTypes.Role, string.IsNullOrWhiteSpace(user.Role) ? "User" : user.Role)
            };

            var claimsIdentity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);

            var authProperties = new AuthenticationProperties
            {
                IsPersistent = true,
                ExpiresUtc = DateTimeOffset.UtcNow.AddHours(24)
            };

            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                new ClaimsPrincipal(claimsIdentity),
                authProperties);
        }

        [HttpPost]
        [Authorize(Roles = "Admin")]
        public override async Task<ActionResult> Insert([FromBody] UserDTO dto, CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(dto.Password))
            {
                return BadRequest("Password is required.");
            }

            var exists = await Repository.FindByExpression(u => u.Name == dto.Name).AnySafeAsync(cancellationToken);
            if (exists)
            {
                return Conflict("A user with this username already exists.");
            }

            var user = Mapper.Map<User>(dto, x =>
            {
                x.Items[DTOConfiguration.ContextKey] = this.UnitOfWork;
            });

            user.Password = passwordHasher.HashPassword(user, dto.Password);

            Repository.Add(user);
            await this.UnitOfWork.Commit();
            return Ok(Mapper.Map<UserDTO>(user));
        }

        [HttpGet("{id:guid}")]
        [Authorize(Roles = "Admin")]
        public override Task<ActionResult> Get(Guid id, CancellationToken cancellationToken = default)
        {
            return base.Get(id, cancellationToken);
        }

        [HttpPut]
        [Authorize(Roles = "Admin")]
        public override async Task<ActionResult> Edit([FromBody] UserDTO dto, CancellationToken cancellationToken = default)
        {
            if (!Guid.TryParse(dto.Id ?? "", out var localGuid))
            {
                return NotFound();
            }

            var user = await Repository.GetByIdAsync(localGuid);
            if (user == null)
            {
                return NotFound();
            }

            if (!string.IsNullOrWhiteSpace(dto.Name)
                && Repository.FindByExpression(u => u.Name == dto.Name && u.Id != user.Id).Any())
            {
                return Conflict("Username is already taken.");
            }

            Mapper.Map(dto, user, x =>
            {
                x.Items[DTOConfiguration.ContextKey] = this.UnitOfWork;
            });

            if (!string.IsNullOrWhiteSpace(dto.Password))
            {
                user.Password = passwordHasher.HashPassword(user, dto.Password);
            }

            await this.UnitOfWork.Commit();
            return Ok(Mapper.Map<UserDTO>(user));
        }

        [HttpDelete("{id?}")]
        [Authorize(Roles = "Admin")]
        public override Task<ActionResult> Delete(Guid? id, CancellationToken cancellationToken = default)
        {
            var currentIdStr = User?.FindFirstValue(ClaimTypes.NameIdentifier);
            if (id.HasValue && Guid.TryParse(currentIdStr, out var currentGuid) && id.Value == currentGuid)
            {
                return Task.FromResult<ActionResult>(BadRequest("You cannot delete your own currently signed-in account."));
            }
            return base.Delete(id, cancellationToken);
        }

        [HttpPost("{id:guid}/reset-2fa")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> AdminResetTwoFactor(Guid id)
        {
            var user = await Repository.GetByIdAsync(id);
            if (user == null) return NotFound("User not found.");

            user.TwoFactorEnabled = false;
            user.TwoFactorSecret = null;
            user.TwoFactorRecoveryCodes = null;
            user.LastTotpTimeStep = null;

            await UnitOfWork.Commit();
            return Ok(new { id = user.Id.ToString(), twoFactorEnabled = false, message = $"2FA has been reset for {user.Name}." });
        }

        [Authorize]
        [HttpGet("login-history")]
        public async Task<ActionResult> GetMyLoginHistory([FromQuery] int take = 20, CancellationToken cancellationToken = default)
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return NotFound("Current user not found.");

            var limit = Math.Clamp(take, 1, 100);
            var history = await UnitOfWork.LoginHistories
                .FindByExpression(h => h.UserId == user.Id || (h.UserId == null && h.Username == user.Name))
                .AsNoTrackingSafe()
                .OrderByDescending(h => h.CreatedAt)
                .Take(limit)
                .Select(h => new LoginHistoryDTO
                {
                    Id = h.Id.ToString(),
                    UserId = h.UserId.HasValue ? h.UserId.ToString() : null,
                    Username = h.Username,
                    IpAddress = h.IpAddress,
                    UserAgent = h.UserAgent,
                    AuthMethod = h.AuthMethod,
                    Succeeded = h.Succeeded,
                    CreatedAt = h.CreatedAt
                })
                .ToListSafeAsync(cancellationToken);

            return Ok(history);
        }

        [Authorize]
        [HttpGet("check-status")]
        public async Task<IActionResult> CheckAuthenticationStatus()
        {
            var userClaims = User.Claims.Select(c => new { c.Type, c.Value });
            var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var emailClaim = User.FindFirstValue(ClaimTypes.Email);
            var roleClaim = User.FindFirstValue(ClaimTypes.Role) ?? "User";
            var currentUser = await GetCurrentUserAsync();

            return Ok(new
            {
                IsAuthenticated = User.Identity != null && User.Identity.IsAuthenticated,
                Id = idClaim,
                Username = User.Identity?.Name,
                Email = emailClaim,
                Role = roleClaim,
                TwoFactorEnabled = currentUser?.TwoFactorEnabled ?? false,
                Claims = userClaims
            });
        }

        [Authorize]
        [HttpGet("lookup")]
        public async Task<IActionResult> LookupUsers(CancellationToken cancellationToken = default)
        {
            var users = await Repository
                .FindByExpression(x => x.IsActive)
                .AsNoTrackingSafe()
                .OrderBy(x => x.Name)
                .Select(x => new { id = x.Id.ToString(), name = x.Name, role = x.Role })
                .ToListSafeAsync(cancellationToken);
            return Ok(users);
        }

        [Authorize]
        [HttpPut("profile")]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
        {
            var user = await GetCurrentUserAsync();
            if (user == null)
            {
                return NotFound("Current user not found.");
            }

            if (string.IsNullOrWhiteSpace(request.Name))
            {
                return BadRequest("Name is required.");
            }

            var duplicate = Repository.FindByExpression(u => u.Name == request.Name && u.Id != user.Id).Any();
            if (duplicate)
            {
                return Conflict("Username is already taken.");
            }

            user.Name = request.Name.Trim();
            user.Email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim();

            await UnitOfWork.Commit();
            await SignInUserAsync(user);

            return Ok(Mapper.Map<UserDTO>(user));
        }

        [Authorize]
        [HttpPost("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
            {
                return BadRequest("Current and new passwords are required.");
            }

            if (request.NewPassword.Length < 4)
            {
                return BadRequest("New password must be at least 4 characters long.");
            }

            var user = await GetCurrentUserAsync();
            if (user == null || string.IsNullOrEmpty(user.Password))
            {
                return NotFound("Current user not found.");
            }

            if (!VerifyPasswordOnly(user, request.CurrentPassword))
            {
                return BadRequest("Current password is incorrect.");
            }

            user.Password = passwordHasher.HashPassword(user, request.NewPassword);
            await UnitOfWork.Commit();
            return Ok(new { message = "Password updated successfully." });
        }

        [Authorize]
        [HttpPost("Logoff")]
        public async Task<IActionResult> Logoff()
        {
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Ok(new { Message = "User logged off successfully." });
        }

        [HttpGet("export")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> ExportCsv(string? filter = null, string? sortBy = null, string? sortDir = null, CancellationToken cancellationToken = default)
        {
            var query = ApplySorting(ApplyAdditionalFilters(Repository.FindByExpression(FindByExpression(filter))).AsNoTrackingSafe(), sortBy, sortDir);
            var rows = await query.Select(SelectExpression).ToListSafeAsync(cancellationToken);
            var bytes = CsvExportHelper.ToCsvBytes(
                rows,
                ("Name", r => r.Name),
                ("Email", r => r.Email),
                ("Role", r => r.Role),
                ("Active", r => r.IsActive ? "Yes" : "No"),
                ("TwoFactorEnabled", r => r.TwoFactorEnabled ? "Enabled" : "Disabled"),
                ("CreatedAt", r => r.CreatedAt)
            );
            return File(bytes, "text/csv", $"users-{DateTime.UtcNow:yyyyMMdd}.csv");
        }

        protected override Expression<Func<User, UserDTO>> SelectExpression => x => new UserDTO()
        {
            Id = x.Id.ToString(),
            Email = x.Email,
            Name = x.Name,
            Role = x.Role,
            IsActive = x.IsActive,
            TwoFactorEnabled = x.TwoFactorEnabled,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt,
            CreatedBy = x.CreatedBy
        };

        protected override Expression<Func<User, bool>> FindByExpression(string? filter)
        {
            return string.IsNullOrWhiteSpace(filter)
                ? x => true
                : x => x.Name.Contains(filter)
                    || (x.Email != null && x.Email.Contains(filter))
                    || x.Role.Contains(filter);
        }

        protected override IQueryable<User> ApplyAdditionalFilters(IQueryable<User> query)
        {
            var role = Request?.Query["role"].ToString();
            if (!string.IsNullOrWhiteSpace(role) && !string.Equals(role, "all", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(x => x.Role == role);
            }
            return query;
        }

        protected override IQueryable<User> ApplySorting(IQueryable<User> query, string? sortBy, string? sortDir)
        {
            bool desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
            return (sortBy?.ToLowerInvariant()) switch
            {
                "name" => desc ? query.OrderByDescending(x => x.Name) : query.OrderBy(x => x.Name),
                "email" => desc ? query.OrderByDescending(x => x.Email) : query.OrderBy(x => x.Email),
                "role" => desc ? query.OrderByDescending(x => x.Role) : query.OrderBy(x => x.Role),
                _ => query.OrderBy(x => x.Name)
            };
        }
    }
}
