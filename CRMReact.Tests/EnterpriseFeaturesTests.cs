using AutoMapper;
using CRMReact.Data;
using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Activities.Entities;
using CRMReact.Domain.AuditLogs.Entities;
using CRMReact.Domain.Automations.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.EmailTemplates.Entities;
using CRMReact.Domain.Notifications.Entities;
using CRMReact.Domain.Products.Entities;
using CRMReact.Domain.Tickets.Entities;
using CRMReact.Domain.Users.Entities;
using CRMReact.DTOs;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Controllers;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System.Security.Claims;
using System.Text;

namespace CRMReact.Tests
{
    public class EnterpriseFeaturesTests
    {
        private static (SqliteConnection Connection, CRMContext Context, UnitOfWork Uow) CreateSqliteUow(string username = "admin")
        {
            var connection = new SqliteConnection("DataSource=:memory:");
            connection.Open();
            var options = new DbContextOptionsBuilder<CRMContext>()
                .UseSqlite(connection)
                .Options;
            var userProvider = new StubCurrentUserProvider(username, Guid.NewGuid());
            var context = new CRMContext(options, userProvider);
            context.Database.Migrate();
            return (connection, context, new UnitOfWork(context));
        }

        private static IMapper CreateMapper()
        {
            var config = new MapperConfiguration(x => x.AddMaps([typeof(DTOConfiguration).Assembly]), new LoggerFactory());
            return config.CreateMapper();
        }

        private static void AttachHttpContext(ControllerBase controller, string username = "admin", Guid? userId = null, string role = "Admin")
        {
            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.Name, username),
                new Claim(ClaimTypes.Role, role)
            };
            if (userId.HasValue)
            {
                claims.Add(new Claim(ClaimTypes.NameIdentifier, userId.Value.ToString()));
            }
            var httpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"))
            };
            httpContext.Request.Headers.UserAgent = "CRMTestRunner/1.0";
            controller.ControllerContext = new ControllerContext { HttpContext = httpContext };
        }

        [Fact]
        public async Task AuditLogs_ShouldCaptureFieldDiffsOnAccountUpdate_AndRedactUserSecrets()
        {
            var (conn, ctx, uow) = CreateSqliteUow("auditor");
            using (conn)
            using (ctx)
            {
                var acc = new Account { Id = Guid.NewGuid(), Name = "Old Name", Status = "Prospect" };
                uow.Accounts.Add(acc);
                await uow.Commit();

                acc.Name = "New Name";
                acc.Status = "Customer";
                await uow.Commit();

                // Verify secret fields are never audited even if a user changes
                var user = new User { Id = Guid.NewGuid(), Name = "secretuser", Password = "hashed_value", TwoFactorSecret = "SUPER_SECRET" };
                uow.Users.Add(user);
                await uow.Commit();

                var logs = await ctx.Set<AuditLog>().Where(a => a.EntityId == acc.Id).ToListAsync();
                Assert.Contains(logs, l => l.Action == "Created" && l.FieldName == "Record");
                Assert.Contains(logs, l => l.Action == "Updated" && l.FieldName == "Name" && l.OldValue == "Old Name" && l.NewValue == "New Name");
                Assert.Contains(logs, l => l.Action == "Updated" && l.FieldName == "Status" && l.OldValue == "Prospect" && l.NewValue == "Customer");
                Assert.DoesNotContain(await ctx.Set<AuditLog>().ToListAsync(), l => l.FieldName == "Password" || l.FieldName == "TwoFactorSecret");
            }
        }

        [Fact]
        public async Task CalendarController_ShouldReturnAggregatedEvents_AndValidIcsFeed()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var targetDate = DateTime.UtcNow.Date.AddDays(5);
                uow.Activities.Add(new Activity { Id = Guid.NewGuid(), Type = "Meeting", Subject = "Demo Call", DueDate = targetDate });
                uow.Deals.Add(new Deal { Id = Guid.NewGuid(), Title = "Big Deal", Stage = "Proposal", Value = 15000, Currency = "EUR", ExpectedCloseDate = targetDate });
                uow.Tickets.Add(new Ticket { Id = Guid.NewGuid(), Title = "SLA Ticket", Description = "Desc", Date = DateTime.UtcNow, Status = "Open", Priority = "High", DueDate = targetDate });
                await uow.Commit();

                var controller = new CalendarController(uow);
                AttachHttpContext(controller);

                var res = await controller.GetEvents(targetDate.AddDays(-2), targetDate.AddDays(2));
                var ok = Assert.IsType<OkObjectResult>(res);
                var items = Assert.IsAssignableFrom<IEnumerable<CalendarController.CalendarEventItem>>(ok.Value).ToList();
                Assert.Equal(3, items.Count);

                var icsResult = await controller.ExportIcs(targetDate.AddDays(-2), targetDate.AddDays(2));
                var file = Assert.IsType<FileContentResult>(icsResult);
                var icsText = Encoding.UTF8.GetString(file.FileContents);
                Assert.Contains("BEGIN:VCALENDAR", icsText);
                Assert.Contains("Demo Call", icsText);
                Assert.Contains("Big Deal", icsText);
                Assert.Contains("SLA Ticket", icsText);
                Assert.Contains("END:VCALENDAR", icsText);
            }
        }

        [Fact]
        public async Task DealLineItems_ShouldRecalculateDealValue_AndPersistMultiCurrency()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var prod = new Product { Id = Guid.NewGuid(), Name = "CRM Pro License", Sku = "CRM-PRO", UnitPrice = 200m, Currency = "BRL", IsActive = true };
                var deal = new Deal { Id = Guid.NewGuid(), Title = "Brazil Expansion", Stage = "Proposal", Currency = "BRL", Value = 0m };
                uow.Products.Add(prod);
                uow.Deals.Add(deal);
                await uow.Commit();

                var controller = new DealController(uow, CreateMapper());
                AttachHttpContext(controller);

                // 3 * 200 = 600, 10% discount = 540
                var addRes = await controller.AddLineItem(deal.Id, new DealLineItemDTO
                {
                    ProductId = prod.Id.ToString(),
                    Description = "CRM Pro License",
                    Quantity = 3,
                    UnitPrice = 200m,
                    DiscountPercent = 10m
                });
                Assert.IsType<OkObjectResult>(addRes);

                var reloadedDeal = await ctx.Set<Deal>().FindAsync(deal.Id);
                Assert.NotNull(reloadedDeal);
                Assert.Equal("BRL", reloadedDeal!.Currency);
                Assert.Equal(540m, reloadedDeal.Value);
            }
        }

        [Fact]
        public async Task AutomationEngine_ShouldRunDealWonAndUrgentTicketRules()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var acc = new Account { Id = Guid.NewGuid(), Name = "Prospect Co", Status = "Prospect" };
                var deal = new Deal { Id = Guid.NewGuid(), Title = "Enterprise Deal", Stage = "Won", Value = 25000, AccountId = acc.Id };
                uow.Accounts.Add(acc);
                uow.Deals.Add(deal);
                uow.AutomationRules.Add(new AutomationRule { Id = Guid.NewGuid(), Name = "Upgrade Account", TriggerType = "DealWon", ActionType = "SetAccountCustomer", IsActive = true });
                uow.AutomationRules.Add(new AutomationRule { Id = Guid.NewGuid(), Name = "Create Onboarding", TriggerType = "DealWon", ActionType = "CreateFollowUpTask", IsActive = true });
                uow.AutomationRules.Add(new AutomationRule { Id = Guid.NewGuid(), Name = "Urgent SLA", TriggerType = "TicketUrgentCreated", ActionType = "SetTicketSla24h", IsActive = true });
                await uow.Commit();

                var engine = new AutomationEngine(uow);
                await engine.OnDealWonAsync(deal);

                var updatedAcc = await ctx.Set<Account>().FindAsync(acc.Id);
                Assert.Equal("Customer", updatedAcc!.Status);
                Assert.Contains(await ctx.Set<Activity>().ToListAsync(), a => a.DealId == deal.Id && a.Type == "Task");

                var urgentTicket = new Ticket { Id = Guid.NewGuid(), Title = "Outage!", Description = "Down", Date = DateTime.UtcNow, Priority = "Urgent", Status = "Open" };
                uow.Tickets.Add(urgentTicket);
                await uow.Commit();

                await engine.OnTicketCreatedAsync(urgentTicket);
                var reloadedTicket = await ctx.Set<Ticket>().FindAsync(urgentTicket.Id);
                Assert.NotNull(reloadedTicket!.DueDate);
            }
        }

        [Fact]
        public async Task NotificationService_ShouldNotifyMentionedUsers_AndExcludeAuthor()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var author = new User { Id = Guid.NewGuid(), Name = "alice", Password = "p", Role = "User", IsActive = true };
                var target = new User { Id = Guid.NewGuid(), Name = "bob", Password = "p", Role = "Support", IsActive = true };
                uow.Users.Add(author);
                uow.Users.Add(target);
                await uow.Commit();

                var service = new NotificationService(uow, hubContext: null);
                await service.NotifyMentionsAsync("Hey @bob and @alice please review this!", "Ticket #1", "/tickets/1", excludeUserId: author.Id);

                var notifications = await ctx.Set<Notification>().ToListAsync();
                Assert.Single(notifications);
                Assert.Equal(target.Id, notifications[0].UserId);
                Assert.Equal("Mention", notifications[0].Type);
            }
        }

        [Fact]
        public async Task ImportAndDuplicateControllers_ShouldImportSkipDuplicates_AndMergeSafely()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var importCtrl = new ImportController(uow);
                AttachHttpContext(importCtrl);

                var csv = "FullName,Email,Phone\nJane Doe,jane@acme.com,555-0100\nJane Duplicate,jane@acme.com,555-0101\nJohn Smith,john@acme.com,555-0102";
                var execRes = await importCtrl.Execute(new ImportController.CsvExecuteRequest
                {
                    EntityType = "Contacts",
                    CsvContent = csv,
                    SkipDuplicates = true,
                    ColumnMapping = new Dictionary<string, string>
                    {
                        ["Name"] = "FullName",
                        ["Email"] = "Email",
                        ["Telephone"] = "Phone"
                    }
                });
                Assert.IsType<OkObjectResult>(execRes);
                Assert.Equal(2, await ctx.Set<Contact>().CountAsync()); // Duplicate email skipped!

                // Now add an explicit duplicate and verify merge repoints tickets
                var primary = await ctx.Set<Contact>().FirstAsync(c => c.Email == "jane@acme.com");
                var dup = new Contact { Id = Guid.NewGuid(), Name = "Jane Doe", Email = "jane@acme.com", JobTitle = "CTO" };
                uow.Contacts.Add(dup);
                await uow.Commit();

                var ticket = new Ticket { Id = Guid.NewGuid(), Title = "Linked to dup", Description = "Test", Date = DateTime.UtcNow, ContactId = dup.Id };
                uow.Tickets.Add(ticket);
                await uow.Commit();

                var dupCtrl = new DuplicateController(uow);
                AttachHttpContext(dupCtrl);
                var mergeRes = await dupCtrl.MergeContacts(new DuplicateController.MergeRequest { PrimaryId = primary.Id, DuplicateId = dup.Id });
                Assert.IsType<OkObjectResult>(mergeRes);

                Assert.Null(await ctx.Set<Contact>().FindAsync(dup.Id));
                var repointedTicket = await ctx.Set<Ticket>().FindAsync(ticket.Id);
                Assert.Equal(primary.Id, repointedTicket!.ContactId);
                var updatedPrimary = await ctx.Set<Contact>().FindAsync(primary.Id);
                Assert.Equal("CTO", updatedPrimary!.JobTitle);
            }
        }

        [Fact]
        public async Task EmailTemplateController_ShouldRenderMergeFields_AndLogEmailActivity()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var acc = new Account { Id = Guid.NewGuid(), Name = "Globex" };
                var con = new Contact { Id = Guid.NewGuid(), Name = "Hank Scorpio", Email = "hank@globex.com", AccountId = acc.Id };
                var tpl = new EmailTemplate
                {
                    Id = Guid.NewGuid(),
                    Name = "Welcome",
                    Category = "Sales",
                    Subject = "Hello {{contact.name}} from {{account.name}}",
                    Body = "Hi {{contact.firstName}}, welcome!"
                };
                uow.Accounts.Add(acc);
                uow.Contacts.Add(con);
                uow.EmailTemplates.Add(tpl);
                await uow.Commit();

                var ctrl = new EmailTemplateController(uow, CreateMapper());
                AttachHttpContext(ctrl);

                var logRes = await ctrl.LogSent(tpl.Id, new EmailTemplateController.RenderTemplateRequest
                {
                    ContactId = con.Id,
                    AccountId = acc.Id
                });
                Assert.IsType<OkObjectResult>(logRes);

                var logged = await ctx.Set<Activity>().FirstOrDefaultAsync(a => a.ContactId == con.Id && a.Type == "Email");
                Assert.NotNull(logged);
                Assert.Equal("Hello Hank Scorpio from Globex", logged!.Subject);
                Assert.Contains("Hi Hank, welcome!", logged.Description);
            }
        }

        [Fact]
        public async Task UserController_ShouldEnforceAdminRbac_Reset2FA_AndRecordLoginHistory()
        {
            var insertAuth = typeof(UserController).GetMethod("Insert")!
                .GetCustomAttributes(typeof(AuthorizeAttribute), true)
                .Cast<AuthorizeAttribute>()
                .FirstOrDefault();
            Assert.NotNull(insertAuth);
            Assert.Equal("Admin", insertAuth!.Roles);

            var resetAuth = typeof(UserController).GetMethod("AdminResetTwoFactor")!
                .GetCustomAttributes(typeof(AuthorizeAttribute), true)
                .Cast<AuthorizeAttribute>()
                .FirstOrDefault();
            Assert.NotNull(resetAuth);
            Assert.Equal("Admin", resetAuth!.Roles);

            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var hasher = new PasswordHasher<User>();
                var target = new User
                {
                    Id = Guid.NewGuid(),
                    Name = "lockeduser",
                    Role = "User",
                    IsActive = true,
                    TwoFactorEnabled = true,
                    TwoFactorSecret = "encrypted",
                    TwoFactorRecoveryCodes = "[\"hash\"]"
                };
                target.Password = hasher.HashPassword(target, "pass123");
                uow.Users.Add(target);
                await uow.Commit();

                var controller = new UserController(uow, CreateMapper(), hasher, new TotpService());
                AttachHttpContext(controller, "admin", Guid.NewGuid(), "Admin");

                var resetRes = await controller.AdminResetTwoFactor(target.Id);
                Assert.IsType<OkObjectResult>(resetRes);

                var updated = await ctx.Set<User>().FindAsync(target.Id);
                Assert.False(updated!.TwoFactorEnabled);
                Assert.Null(updated.TwoFactorSecret);

                // Wrong password login should record failed LoginHistory entry
                var loginRes = await controller.Login(new UserController.LoginRequest { Name = "lockeduser", Password = "wrongpassword" });
                Assert.IsType<UnauthorizedObjectResult>(loginRes);
                var history = await ctx.Set<LoginHistory>().Where(h => h.Username == "lockeduser").ToListAsync();
                Assert.Single(history);
                Assert.False(history[0].Succeeded);
            }
        }

        [Fact]
        public async Task AttachmentController_ShouldUploadDownloadDelete_AndRejectDisallowedExtensions()
        {
            var tempDir = Path.Combine(Path.GetTempPath(), $"crmreact-test-{Guid.NewGuid():N}");
            var (conn, ctx, uow) = CreateSqliteUow();
            try
            {
                using (conn)
                using (ctx)
                {
                    var acc = new Account { Id = Guid.NewGuid(), Name = "Upload Co" };
                    uow.Accounts.Add(acc);
                    await uow.Commit();

                    var config = new ConfigurationBuilder()
                        .AddInMemoryCollection(new Dictionary<string, string?> { ["Storage:UploadsPath"] = tempDir })
                        .Build();

                    var ctrl = new AttachmentController(uow, config);
                    AttachHttpContext(ctrl);

                    // Reject .exe
                    var badBytes = Encoding.UTF8.GetBytes("bad");
                    var badFile = new FormFile(new MemoryStream(badBytes), 0, badBytes.Length, "file", "malware.exe");
                    var badRes = await ctrl.Upload(badFile, accountId: acc.Id, null, null, null);
                    Assert.IsType<BadRequestObjectResult>(badRes);

                    // Allow .txt even if client spoofs ContentType: text/html -> server must map text/plain, set nosniff, and refuse inline
                    var goodBytes = Encoding.UTF8.GetBytes("<script>alert(1)</script>");
                    var goodFile = new FormFile(new MemoryStream(goodBytes), 0, goodBytes.Length, "file", "contract.txt")
                    {
                        Headers = new HeaderDictionary(),
                        ContentType = "text/html"
                    };
                    var okRes = Assert.IsType<OkObjectResult>(await ctrl.Upload(goodFile, accountId: acc.Id, null, null, null));
                    var dto = Assert.IsType<AttachmentDTO>(okRes.Value);
                    Assert.Equal("contract.txt", dto.FileName);
                    Assert.Equal("text/plain", dto.ContentType);
                    Assert.NotNull(dto.Id);

                    var attachmentGuid = Guid.Parse(dto.Id!);
                    var inlineRes = await ctrl.Download(attachmentGuid, inline: true);
                    var physical = Assert.IsType<PhysicalFileResult>(inlineRes);
                    Assert.Equal("application/octet-stream", physical.ContentType);
                    Assert.Equal("contract.txt", physical.FileDownloadName);
                    Assert.Equal("nosniff", ctrl.Response.Headers.XContentTypeOptions.ToString());
                    Assert.True(System.IO.File.Exists(physical.FileName));

                    var delRes = await ctrl.Delete(attachmentGuid);
                    Assert.IsAssignableFrom<IActionResult>(delRes);
                    Assert.True(delRes is OkResult or OkObjectResult);
                    Assert.False(System.IO.File.Exists(physical.FileName));
                }
            }
            finally
            {
                if (Directory.Exists(tempDir)) Directory.Delete(tempDir, true);
            }
        }

        [Fact]
        public void CsvExportHelper_ShouldNeutralizeFormulaInjection_WhilePreservingNumbers()
        {
            var rows = new[]
            {
                new { Name = "=HYPERLINK(\"http://evil\")", Notes = "@SUM(A1:A2)", Amount = -42.50m }
            };
            var bytes = CsvExportHelper.ToCsvBytes(
                rows,
                ("Name", r => r.Name),
                ("Notes", r => r.Notes),
                ("Amount", r => r.Amount));
            var csv = Encoding.UTF8.GetString(bytes);

            Assert.Contains("'=HYPERLINK", csv);
            Assert.Contains("'@SUM(A1:A2)", csv);
            Assert.Contains(",-42.50", csv);
        }

        [Fact]
        public async Task SecurityHardening_UserSelfDeleteBlocked_ExportAdminOnly_AndMergeClampsLongNotes()
        {
            var exportAuth = typeof(UserController).GetMethod("ExportCsv")!
                .GetCustomAttributes(typeof(AuthorizeAttribute), true)
                .Cast<AuthorizeAttribute>()
                .FirstOrDefault();
            Assert.NotNull(exportAuth);
            Assert.Equal("Admin", exportAuth!.Roles);

            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var adminId = Guid.NewGuid();
                var userCtrl = new UserController(uow, CreateMapper(), new PasswordHasher<User>(), new TotpService());
                AttachHttpContext(userCtrl, "admin", adminId, "Admin");

                var selfDel = await userCtrl.Delete(adminId);
                Assert.IsType<BadRequestObjectResult>(selfDel);

                var c1 = new Contact { Id = Guid.NewGuid(), Name = "Long Notes 1", Notes = new string('A', 1500) };
                var c2 = new Contact { Id = Guid.NewGuid(), Name = "Long Notes 2", Notes = new string('B', 1500), Tags = "vip" };
                uow.Contacts.Add(c1);
                uow.Contacts.Add(c2);
                await uow.Commit();

                var dupCtrl = new DuplicateController(uow);
                AttachHttpContext(dupCtrl);
                var res = await dupCtrl.MergeContacts(new DuplicateController.MergeRequest { PrimaryId = c1.Id, DuplicateId = c2.Id });
                Assert.IsType<OkObjectResult>(res);

                var merged = await ctx.Set<Contact>().FindAsync(c1.Id);
                Assert.NotNull(merged);
                Assert.Equal(2000, merged!.Notes!.Length);
                Assert.Equal("vip", merged.Tags);
            }
        }

        private class StubCurrentUserProvider : ICurrentUserProvider
        {
            public StubCurrentUserProvider(string? userName, Guid? userId)
            {
                Username = userName;
                UserId = userId;
            }
            public string? Username { get; }
            public Guid? UserId { get; }
        }
    }
}
