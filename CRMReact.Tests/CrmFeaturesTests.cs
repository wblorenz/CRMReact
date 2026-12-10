using AutoMapper;
using CRMReact.Data;
using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Activities.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.Tickets.Entities;
using CRMReact.Domain.Users.Entities;
using CRMReact.DTOs;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Controllers;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using System.Security.Claims;
using System.Text;

namespace CRMReact.Tests
{
    public class CrmFeaturesTests
    {
        private static (SqliteConnection Connection, CRMContext Context, UnitOfWork Uow) CreateSqliteUow(string username = "tester")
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

        private static void AttachHttpContext(ControllerBase controller, string username = "admin", Guid? userId = null)
        {
            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.Name, username),
                new Claim(ClaimTypes.Role, "Admin")
            };
            if (userId.HasValue)
            {
                claims.Add(new Claim(ClaimTypes.NameIdentifier, userId.Value.ToString()));
            }
            var httpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity(claims, "TestAuth"))
            };
            controller.ControllerContext = new ControllerContext { HttpContext = httpContext };
        }

        [Fact]
        public void DashboardController_ShouldRequireAuthorization()
        {
            var hasAuthorize = typeof(DashboardController)
                .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true)
                .Any();
            Assert.True(hasAuthorize);
        }

        [Fact]
        public async Task AuditFields_ShouldAutoPopulateOnInsertAndUpdate()
        {
            var (conn, ctx, uow) = CreateSqliteUow("alice");
            using (conn)
            using (ctx)
            {
                var acc = new Account { Id = Guid.NewGuid(), Name = "Acme Corp", Status = "Customer" };
                uow.Accounts.Add(acc);
                await uow.Commit();

                Assert.NotEqual(default, acc.CreatedAt);
                Assert.NotNull(acc.UpdatedAt);
                Assert.Equal("alice", acc.CreatedBy);

                var originalCreatedAt = acc.CreatedAt;
                await Task.Delay(15);
                acc.Industry = "SaaS";
                await uow.Commit();

                Assert.Equal(originalCreatedAt, acc.CreatedAt);
                Assert.Equal("alice", acc.CreatedBy);
                Assert.True(acc.UpdatedAt >= originalCreatedAt);
            }
        }

        [Fact]
        public async Task Pagination_ShouldReturnExactPageSlice_NotCumulativeToCount()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                for (int i = 1; i <= 25; i++)
                {
                    uow.Accounts.Add(new Account { Id = Guid.NewGuid(), Name = $"Account {i:D2}" });
                }
                await uow.Commit();

                var controller = new AccountController(uow, CreateMapper());
                AttachHttpContext(controller);

                var page2 = await controller.GetAllEntities(null, from: 10, to: 20, sortBy: "name", sortDir: "asc");
                Assert.Equal(25, page2.Count);
                Assert.NotNull(page2.Entities);
                var items = page2.Entities.ToList();
                Assert.Equal(10, items.Count);
                Assert.Equal("Account 11", items.First().Name);
                Assert.Equal("Account 20", items.Last().Name);
            }
        }

        [Fact]
        public async Task DealController_UpdateStage_ShouldUpdateStageAndProbability()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var dealId = Guid.NewGuid();
                uow.Deals.Add(new Deal { Id = dealId, Title = "Enterprise Plan", Stage = "Proposal", Value = 50000, Probability = 50 });
                await uow.Commit();

                var controller = new DealController(uow, CreateMapper());
                AttachHttpContext(controller);

                var wonResult = await controller.UpdateStage(dealId, new DealController.UpdateStageRequest { Stage = "Won" });
                var okWon = Assert.IsType<OkObjectResult>(wonResult);
                var wonDto = Assert.IsType<DealDTO>(okWon.Value);
                Assert.Equal("Won", wonDto.Stage);
                Assert.Equal(100, wonDto.Probability);

                var lostResult = await controller.UpdateStage(dealId, new DealController.UpdateStageRequest { Stage = "Lost" });
                var okLost = Assert.IsType<OkObjectResult>(lostResult);
                var lostDto = Assert.IsType<DealDTO>(okLost.Value);
                Assert.Equal("Lost", lostDto.Stage);
                Assert.Equal(0, lostDto.Probability);
            }
        }

        [Fact]
        public async Task ActivityController_ToggleComplete_ShouldToggleStatusAndTimestamp()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var actId = Guid.NewGuid();
                uow.Activities.Add(new Activity { Id = actId, Type = "Task", Subject = "Call prospect", IsCompleted = false });
                await uow.Commit();

                var controller = new ActivityController(uow, CreateMapper());
                AttachHttpContext(controller);

                var res1 = await controller.ToggleComplete(actId);
                var dto1 = Assert.IsType<ActivityDTO>(Assert.IsType<OkObjectResult>(res1).Value);
                Assert.True(dto1.IsCompleted);
                Assert.NotNull(dto1.CompletedAt);

                var res2 = await controller.ToggleComplete(actId);
                var dto2 = Assert.IsType<ActivityDTO>(Assert.IsType<OkObjectResult>(res2).Value);
                Assert.False(dto2.IsCompleted);
                Assert.Null(dto2.CompletedAt);
            }
        }

        [Fact]
        public async Task TicketController_CommentsCrud_ShouldWork()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var ticketId = Guid.NewGuid();
                uow.Tickets.Add(new Ticket
                {
                    Id = ticketId,
                    Title = "Login fails",
                    Description = "Cannot sign in",
                    Date = DateTime.UtcNow,
                    Status = "Open",
                    Priority = "High"
                });
                await uow.Commit();

                var controller = new TicketController(uow, CreateMapper());
                AttachHttpContext(controller, "support_agent");

                var addRes = await controller.AddComment(ticketId, new TicketController.CreateCommentRequest
                {
                    Content = "Investigating session cookie",
                    IsInternal = true
                });
                var created = Assert.IsType<TicketCommentDTO>(Assert.IsType<OkObjectResult>(addRes).Value);
                Assert.True(created.IsInternal);
                Assert.Equal("support_agent", created.AuthorName);

                var listRes = await controller.GetComments(ticketId);
                var list = Assert.IsType<List<TicketCommentDTO>>(Assert.IsType<OkObjectResult>(listRes).Value);
                Assert.Single(list);

                var delRes = await controller.DeleteComment(ticketId, Guid.Parse(created.Id!));
                Assert.IsType<OkObjectResult>(delRes);
            }
        }

        [Fact]
        public async Task SearchAndDashboardControllers_ShouldReturnAggregatedData()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var acc = new Account { Id = Guid.NewGuid(), Name = "Globex Corp", Status = "Customer", Industry = "Tech" };
                var con = new Contact { Id = Guid.NewGuid(), Name = "Hank Scorpio", Email = "hank@globex.com", AccountId = acc.Id };
                var deal = new Deal { Id = Guid.NewGuid(), Title = "Globex Expansion", Stage = "Negotiation", Value = 120000, Probability = 75, AccountId = acc.Id };
                var ticket = new Ticket { Id = Guid.NewGuid(), Title = "Globex API key", Description = "Needs rotation", Date = DateTime.UtcNow, Status = "InProgress", Priority = "Urgent", ContactId = con.Id };
                var act = new Activity { Id = Guid.NewGuid(), Type = "Task", Subject = "Follow up Globex", DueDate = DateTime.UtcNow.AddDays(-2), IsCompleted = false, AccountId = acc.Id };

                uow.Accounts.Add(acc);
                uow.Contacts.Add(con);
                uow.Deals.Add(deal);
                uow.Tickets.Add(ticket);
                uow.Activities.Add(act);
                await uow.Commit();

                var searchController = new SearchController(uow);
                AttachHttpContext(searchController);
                var searchOk = Assert.IsType<OkObjectResult>(await searchController.Search("Globex"));
                Assert.NotNull(searchOk.Value);

                var dashController = new DashboardController(uow);
                AttachHttpContext(dashController);
                var dashOk = Assert.IsType<OkObjectResult>(await dashController.ReturnDashboard());
                var json = System.Text.Json.JsonSerializer.Serialize(dashOk.Value);
                Assert.Contains("\"numberOfAccounts\":1", json);
                Assert.Contains("\"numberOfContacts\":1", json);
                Assert.Contains("\"numberOfTicketsOpen\":1", json);
                Assert.Contains("\"totalPipelineValue\":120000", json);
                Assert.Contains("\"overdueTasksCount\":1", json);
            }
        }

        [Fact]
        public void CsvExportHelper_ShouldEscapeCommasAndQuotes()
        {
            var rows = new[]
            {
                new { Name = "Acme, \"Inc.\"", Value = 42 }
            };
            var bytes = CsvExportHelper.ToCsvBytes(rows, ("Name", r => r.Name), ("Value", r => r.Value));
            var csv = Encoding.UTF8.GetString(bytes).TrimStart('\uFEFF');
            Assert.Contains("\"Acme, \"\"Inc.\"\"\",42", csv);
        }

        [Fact]
        public async Task DomainValidationExceptionHandler_ShouldReturnHttp400ValidationProblemDetails()
        {
            var logger = new LoggerFactory().CreateLogger<CRMReact.Server.Handlers.DomainValidationExceptionHandler>();
            var handler = new CRMReact.Server.Handlers.DomainValidationExceptionHandler(logger);

            var httpContext = new DefaultHttpContext();
            httpContext.Request.Path = "/api/Contact";
            httpContext.Response.Body = new MemoryStream();

            var ex = new CRMReact.Domain.Base.Exceptions.DomainValidationException(new[]
            {
                new System.ComponentModel.DataAnnotations.ValidationResult("Name is required", new[] { "Name" }),
                new System.ComponentModel.DataAnnotations.ValidationResult("Email is invalid", new[] { "Email" })
            });

            var handled = await handler.TryHandleAsync(httpContext, ex, CancellationToken.None);

            Assert.True(handled);
            Assert.Equal(StatusCodes.Status400BadRequest, httpContext.Response.StatusCode);

            httpContext.Response.Body.Position = 0;
            using var doc = await System.Text.Json.JsonDocument.ParseAsync(httpContext.Response.Body);
            var root = doc.RootElement;
            Assert.Equal(400, root.GetProperty("status").GetInt32());
            Assert.Equal("Validation Failed", root.GetProperty("title").GetString());
            Assert.Contains("Name is required", root.GetProperty("detail").GetString());
            Assert.Equal("Name is required", root.GetProperty("errors").GetProperty("Name")[0].GetString());
            Assert.Equal("Email is invalid", root.GetProperty("errors").GetProperty("Email")[0].GetString());
        }

        [Fact]
        public async Task DealService_ShouldRejectInvalidStageAndKeepExistingStage()
        {
            var (conn, ctx, uow) = CreateSqliteUow();
            using (conn)
            using (ctx)
            {
                var dealId = Guid.NewGuid();
                uow.Deals.Add(new Deal { Id = dealId, Title = "Guardrail Deal", Stage = "Qualified", Value = 1000, Probability = 30 });
                await uow.Commit();

                var service = new DealService(uow);
                var updated = await service.UpdateStageAsync(dealId, "NotARealStage");
                Assert.NotNull(updated);
                Assert.Equal("Qualified", updated!.Stage);
                Assert.Equal(30, updated.Probability);
            }
        }

        private class StubCurrentUserProvider : ICurrentUserProvider
        {
            public string? Username { get; }
            public Guid? UserId { get; }

            public StubCurrentUserProvider(string? username, Guid? userId)
            {
                Username = username;
                UserId = userId;
            }
        }
    }
}
