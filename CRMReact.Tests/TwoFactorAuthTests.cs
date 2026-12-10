using AutoMapper;
using CRMReact.Data;
using CRMReact.Domain.Users.Entities;
using CRMReact.DTOs;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Controllers;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using System.Security.Claims;
using System.Text.Json;

namespace CRMReact.Tests
{
    public class TwoFactorAuthTests
    {
        [Fact]
        public void TotpService_ShouldMatchRfc6238Sha1TestVector()
        {
            // RFC 6238 Appendix B: SHA-1 key = "12345678901234567890" -> Base32 "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
            // At T = 59s, 8-digit TOTP is 94287082, so 6-digit TOTP is 287082.
            var service = new TotpService();
            const string rfcSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
            var timestamp = DateTimeOffset.FromUnixTimeSeconds(59);

            var code = service.ComputeCode(rfcSecret, timestamp);
            Assert.Equal("287082", code);

            Assert.True(service.VerifyCode(rfcSecret, "287082", out var step, timestamp));
            Assert.Equal(1, step);

            // Drift of ±1 step (30s) should succeed
            Assert.True(service.VerifyCode(rfcSecret, "287082", out _, DateTimeOffset.FromUnixTimeSeconds(89), allowedDriftSteps: 1));
            // Drift of 2 steps (60s) should fail
            Assert.False(service.VerifyCode(rfcSecret, "287082", out _, DateTimeOffset.FromUnixTimeSeconds(120), allowedDriftSteps: 1));
        }

        [Fact]
        public void TotpService_RecoveryCodes_ShouldHashAndVerifyCaseAndHyphenInsensitively()
        {
            var service = new TotpService();
            var codes = service.GenerateRecoveryCodes(8);
            Assert.Equal(8, codes.Count);
            Assert.All(codes, c => Assert.Matches(@"^[A-Z2-9]{4}-[A-Z2-9]{4}$", c));

            var sample = codes[0];
            var hash = service.HashRecoveryCode(sample);
            Assert.NotEqual(sample, hash);
            Assert.True(service.VerifyRecoveryCode(hash, sample));
            Assert.True(service.VerifyRecoveryCode(hash, sample.Replace("-", "").ToLowerInvariant()));
            Assert.False(service.VerifyRecoveryCode(hash, "WRONG-CODE"));
        }

        [Fact]
        public async Task FullTwoFactorLifecycle_SetupEnableLoginRecoveryAndDisable_ShouldWork()
        {
            using var conn = new SqliteConnection("DataSource=:memory:");
            conn.Open();
            var options = new DbContextOptionsBuilder<CRMContext>().UseSqlite(conn).Options;
            using var ctx = new CRMContext(options);
            ctx.Database.Migrate();
            var uow = new UnitOfWork(ctx);

            var hasher = new PasswordHasher<User>();
            var user = new User
            {
                Id = Guid.NewGuid(),
                Name = "secure_user",
                Email = "secure@crm.local",
                Role = "Admin",
                IsActive = true
            };
            user.Password = hasher.HashPassword(user, "SecretPass123!");
            uow.Users.Add(user);
            await uow.Commit();

            var totp = new TotpService();
            var dataProtection = new EphemeralDataProtectionProvider();
            var mapper = CreateMapper();
            var authSpy = new SpyAuthenticationService();
            var controller = new UserController(uow, mapper, hasher, totp, dataProtection);
            AttachUserContext(controller, authSpy, user);

            // 1. Setup 2FA
            var setupResult = Assert.IsType<OkObjectResult>(await controller.SetupTwoFactor());
            var setupJson = JsonDocument.Parse(JsonSerializer.Serialize(setupResult.Value)).RootElement;
            var setupToken = setupJson.GetProperty("setupToken").GetString()!;
            var manualKey = setupJson.GetProperty("manualEntryKey").GetString()!;
            var otpauthUri = setupJson.GetProperty("otpauthUri").GetString()!;
            Assert.StartsWith("otpauth://totp/", otpauthUri);
            Assert.Contains(manualKey, otpauthUri);

            // 2. Enable 2FA with invalid code fails
            Assert.IsType<BadRequestObjectResult>(await controller.EnableTwoFactor(new UserController.EnableTwoFactorRequest
            {
                SetupToken = setupToken,
                Code = "000000"
            }));
            Assert.False(user.TwoFactorEnabled);

            // 3. Enable 2FA with valid TOTP code succeeds and returns 8 recovery codes
            var currentCode = totp.ComputeCode(manualKey);
            var enableResult = Assert.IsType<OkObjectResult>(await controller.EnableTwoFactor(new UserController.EnableTwoFactorRequest
            {
                SetupToken = setupToken,
                Code = currentCode
            }));
            var enableJson = JsonDocument.Parse(JsonSerializer.Serialize(enableResult.Value)).RootElement;
            Assert.True(enableJson.GetProperty("enabled").GetBoolean());
            var recoveryCodes = enableJson.GetProperty("recoveryCodes").EnumerateArray().Select(e => e.GetString()!).ToList();
            Assert.Equal(8, recoveryCodes.Count);
            Assert.True(user.TwoFactorEnabled);
            Assert.NotNull(user.TwoFactorSecret);
            Assert.NotEqual(manualKey, user.TwoFactorSecret); // Secret must be DataProtection-encrypted at rest

            // 4. Login returns 2FA challenge and does NOT sign in yet
            var loginResult = Assert.IsType<OkObjectResult>(await controller.Login(new UserController.LoginRequest
            {
                Name = "secure_user",
                Password = "SecretPass123!"
            }));
            var loginJson = JsonDocument.Parse(JsonSerializer.Serialize(loginResult.Value)).RootElement;
            Assert.True(loginJson.GetProperty("requiresTwoFactor").GetBoolean());
            var challengeToken = loginJson.GetProperty("twoFactorToken").GetString()!;
            Assert.Equal(0, authSpy.SignInCount);

            // 5. Replaying the exact same TOTP code used in the same 30s step is rejected
            Assert.IsType<UnauthorizedObjectResult>(await controller.VerifyTwoFactor(new UserController.VerifyTwoFactorRequest
            {
                TwoFactorToken = challengeToken,
                Code = currentCode
            }));
            Assert.Equal(0, authSpy.SignInCount);

            // 6. Valid single-use recovery code succeeds and signs in
            var verifyRecoveryResult = Assert.IsType<OkObjectResult>(await controller.VerifyTwoFactor(new UserController.VerifyTwoFactorRequest
            {
                TwoFactorToken = challengeToken,
                Code = recoveryCodes[0]
            }));
            var loggedInDto = Assert.IsType<UserDTO>(verifyRecoveryResult.Value);
            Assert.Equal("secure_user", loggedInDto.Name);
            Assert.True(loggedInDto.TwoFactorEnabled);
            Assert.Null(loggedInDto.Password);
            Assert.Equal(1, authSpy.SignInCount);

            // 7. Reusing the already-consumed recovery code fails
            Assert.IsType<UnauthorizedObjectResult>(await controller.VerifyTwoFactor(new UserController.VerifyTwoFactorRequest
            {
                TwoFactorToken = challengeToken,
                Code = recoveryCodes[0]
            }));

            // 8. Status reports 7 remaining recovery codes
            var statusResult = Assert.IsType<OkObjectResult>(await controller.GetTwoFactorStatus());
            var statusJson = JsonDocument.Parse(JsonSerializer.Serialize(statusResult.Value)).RootElement;
            Assert.True(statusJson.GetProperty("enabled").GetBoolean());
            Assert.Equal(7, statusJson.GetProperty("remainingRecoveryCodes").GetInt32());

            // 9. Disable 2FA fails with wrong password, succeeds with valid password + recovery code
            Assert.IsType<BadRequestObjectResult>(await controller.DisableTwoFactor(new UserController.DisableTwoFactorRequest
            {
                CurrentPassword = "WrongPassword!",
                Code = recoveryCodes[1]
            }));

            Assert.IsType<OkObjectResult>(await controller.DisableTwoFactor(new UserController.DisableTwoFactorRequest
            {
                CurrentPassword = "SecretPass123!",
                Code = recoveryCodes[1]
            }));
            Assert.False(user.TwoFactorEnabled);
            Assert.Null(user.TwoFactorSecret);

            // 10. Login now signs in directly without 2FA challenge
            var directLogin = Assert.IsType<OkObjectResult>(await controller.Login(new UserController.LoginRequest
            {
                Name = "secure_user",
                Password = "SecretPass123!"
            }));
            var directDto = Assert.IsType<UserDTO>(directLogin.Value);
            Assert.False(directDto.TwoFactorEnabled);
            Assert.Equal(2, authSpy.SignInCount);
        }

        private static IMapper CreateMapper()
        {
            var config = new MapperConfiguration(x => x.AddMaps([typeof(DTOConfiguration).Assembly]), new LoggerFactory());
            return config.CreateMapper();
        }

        private static void AttachUserContext(ControllerBase controller, IAuthenticationService authService, User user)
        {
            var services = new ServiceCollection();
            services.AddSingleton(authService);

            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.Name),
                new Claim(ClaimTypes.Role, user.Role)
            };

            var httpContext = new DefaultHttpContext
            {
                RequestServices = services.BuildServiceProvider(),
                User = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"))
            };

            controller.ControllerContext = new ControllerContext { HttpContext = httpContext };
        }

        private class SpyAuthenticationService : IAuthenticationService
        {
            public int SignInCount { get; private set; }

            public Task<AuthenticateResult> AuthenticateAsync(HttpContext context, string? scheme) =>
                Task.FromResult(AuthenticateResult.NoResult());

            public Task ChallengeAsync(HttpContext context, string? scheme, AuthenticationProperties? properties) =>
                Task.CompletedTask;

            public Task ForbidAsync(HttpContext context, string? scheme, AuthenticationProperties? properties) =>
                Task.CompletedTask;

            public Task SignInAsync(HttpContext context, string? scheme, ClaimsPrincipal principal, AuthenticationProperties? properties)
            {
                SignInCount++;
                return Task.CompletedTask;
            }

            public Task SignOutAsync(HttpContext context, string? scheme, AuthenticationProperties? properties) =>
                Task.CompletedTask;
        }
    }
}
