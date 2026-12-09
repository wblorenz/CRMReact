using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Users.Entities;
using CRMReact.DTOs;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;
using System.Security.Claims;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class UserController(IUnitOfWork unitOfWork, IMapper mapper, IPasswordHasher<User> passwordHasher) : AppController<User, UserDTO>(unitOfWork, unitOfWork.Users, mapper)
    {
        public class LoginRequest
        {
            public string? Name { get; set; }
            public string? Password { get; set; }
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

        [HttpPost("Login")]
        public async Task<ActionResult> Login([FromBody] LoginRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Password))
            {
                return Unauthorized("Invalid credentials");
            }

            var user = Repository.FindByExpression(x => x.Name == request.Name).FirstOrDefault();
            if (user == null || string.IsNullOrEmpty(user.Password))
            {
                return Unauthorized("Invalid credentials");
            }

            if (!user.IsActive)
            {
                return Unauthorized("User account is inactive.");
            }

            PasswordVerificationResult verificationResult = PasswordVerificationResult.Failed;
            try
            {
                verificationResult = passwordHasher.VerifyHashedPassword(user, user.Password, request.Password);
            }
            catch (FormatException)
            {
                verificationResult = PasswordVerificationResult.Failed;
            }

            // Transparent upgrade for legacy plain text passwords (e.g. initial seeded admin)
            if (verificationResult == PasswordVerificationResult.Failed && user.Password == request.Password)
            {
                user.Password = passwordHasher.HashPassword(user, request.Password);
                await UnitOfWork.Commit();
                verificationResult = PasswordVerificationResult.Success;
            }

            if (verificationResult == PasswordVerificationResult.Failed)
            {
                return Unauthorized("Invalid credentials");
            }

            if (verificationResult == PasswordVerificationResult.SuccessRehashNeeded)
            {
                user.Password = passwordHasher.HashPassword(user, request.Password);
                await UnitOfWork.Commit();
            }

            var userDto = Mapper.Map<UserDTO>(user);

            await SignInUserAsync(user);

            return Ok(userDto);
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
        [Authorize]
        public override async Task<ActionResult> Insert([FromBody] UserDTO dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Password))
            {
                return BadRequest("Password is required.");
            }

            var exists = Repository.FindByExpression(u => u.Name == dto.Name).Any();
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

        [HttpPut]
        [Authorize]
        public override async Task<ActionResult> Edit([FromBody] UserDTO dto)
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

        [Authorize]
        [HttpGet("check-status")]
        public IActionResult CheckAuthenticationStatus()
        {
            var userClaims = User.Claims.Select(c => new { c.Type, c.Value });
            var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var emailClaim = User.FindFirstValue(ClaimTypes.Email);
            var roleClaim = User.FindFirstValue(ClaimTypes.Role) ?? "User";

            return Ok(new
            {
                IsAuthenticated = User.Identity != null && User.Identity.IsAuthenticated,
                Id = idClaim,
                Username = User.Identity?.Name,
                Email = emailClaim,
                Role = roleClaim,
                Claims = userClaims
            });
        }

        [Authorize]
        [HttpGet("lookup")]
        public IActionResult LookupUsers()
        {
            var users = Repository
                .FindByExpression(x => x.IsActive)
                .OrderBy(x => x.Name)
                .Select(x => new { id = x.Id.ToString(), name = x.Name, role = x.Role })
                .ToList();
            return Ok(users);
        }

        [Authorize]
        [HttpPut("profile")]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
        {
            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            User? user = null;
            if (Guid.TryParse(userIdStr, out var userGuid))
            {
                user = await Repository.GetByIdAsync(userGuid);
            }
            user ??= Repository.FindByExpression(u => u.Name == User.Identity!.Name).FirstOrDefault();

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

            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            User? user = null;
            if (Guid.TryParse(userIdStr, out var userGuid))
            {
                user = await Repository.GetByIdAsync(userGuid);
            }
            user ??= Repository.FindByExpression(u => u.Name == User.Identity!.Name).FirstOrDefault();

            if (user == null || string.IsNullOrEmpty(user.Password))
            {
                return NotFound("Current user not found.");
            }

            PasswordVerificationResult verification;
            try
            {
                verification = passwordHasher.VerifyHashedPassword(user, user.Password, request.CurrentPassword);
            }
            catch (FormatException)
            {
                verification = user.Password == request.CurrentPassword
                    ? PasswordVerificationResult.Success
                    : PasswordVerificationResult.Failed;
            }

            if (verification == PasswordVerificationResult.Failed)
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
        [Authorize]
        public IActionResult ExportCsv(string? filter = null, string? sortBy = null, string? sortDir = null)
        {
            var query = ApplySorting(ApplyAdditionalFilters(Repository.FindByExpression(FindByExpression(filter))), sortBy, sortDir);
            var rows = query.Select(SelectExpression).ToList();
            var bytes = CsvExportHelper.ToCsvBytes(
                rows,
                ("Name", r => r.Name),
                ("Email", r => r.Email),
                ("Role", r => r.Role),
                ("Active", r => r.IsActive ? "Yes" : "No"),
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
