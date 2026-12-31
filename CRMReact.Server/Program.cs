using CRMReact.Data;
using CRMReact.Domain.Automations.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.EmailTemplates.Entities;
using CRMReact.Domain.Users.Entities;
using CRMReact.DTOs.Interfaces;
using CRMReact.Server.Handlers;
using CRMReact.Server.Hubs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

builder.AddServiceDefaults();

// Add services to the container.

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddProblemDetails();
builder.Services.AddHttpContextAccessor();

var dataProtectionBuilder = builder.Services.AddDataProtection()
    .SetApplicationName("CRMReact");
var keyPath = builder.Configuration["DataProtection:KeyPath"];
if (!string.IsNullOrWhiteSpace(keyPath))
{
    Directory.CreateDirectory(keyPath);
    dataProtectionBuilder.PersistKeysToFileSystem(new DirectoryInfo(keyPath));
}

builder.Services.AddSingleton<ITotpService, TotpService>();
builder.Services.AddSignalR();
builder.Services.AddScoped<ICurrentUserProvider, HttpCurrentUserProvider>();
builder.Services.AddScoped<IDashboardService, DashboardService>();
builder.Services.AddScoped<IGlobalSearchService, GlobalSearchService>();
builder.Services.AddScoped<IDealService, DealService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IAutomationEngine, AutomationEngine>();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Data Source=database/database.db";

// Ensure directory exists for file-based SQLite databases (important for clean production/Docker deploys)
var sqliteBuilder = new SqliteConnectionStringBuilder(connectionString);
if (!string.IsNullOrWhiteSpace(sqliteBuilder.DataSource) && sqliteBuilder.DataSource != ":memory:")
{
    var dbDir = Path.GetDirectoryName(Path.GetFullPath(sqliteBuilder.DataSource));
    if (!string.IsNullOrEmpty(dbDir))
    {
        Directory.CreateDirectory(dbDir);
    }
}

builder.Services.AddDbContext<CRMContext>(x =>
{
    x.UseSqlite(connectionString);
});
builder.Services.AddAutoMapper(x => x.AddMaps([typeof(IDTO).Assembly]));
builder.Services.AddExceptionHandler<DomainValidationExceptionHandler>();
DataServices.AddDataServices(builder.Services);
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.LoginPath = "/api/User/Login";
        options.LogoutPath = "/api/User/Logoff";
        options.ExpireTimeSpan = TimeSpan.FromHours(24);
        options.SlidingExpiration = true;
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

var app = builder.Build();

app.MapDefaultEndpoints();
app.UseDefaultFiles();
app.UseRouting();
app.UseStaticFiles();

var autoMigrate = builder.Configuration.GetValue<bool>("Database:AutoMigrate", true);
if (autoMigrate)
{
    using var scope = app.Services.CreateScope();
    var services = scope.ServiceProvider;
    try
    {
        var context = services.GetRequiredService<CRMContext>();
        context.Database.Migrate();

        // Seed helpful default automation rules and email templates on first run
        var uow = services.GetRequiredService<IUnitOfWork>();
        bool seeded = false;
        if (!uow.AutomationRules.FindByExpression(r => true).Any())
        {
            uow.AutomationRules.Add(new AutomationRule
            {
                Id = Guid.NewGuid(),
                Name = "Upgrade Account on Deal Won",
                Description = "Automatically change linked Account status to Customer when a Deal is won.",
                IsActive = true,
                TriggerType = "DealWon",
                ActionType = "SetAccountCustomer"
            });
            uow.AutomationRules.Add(new AutomationRule
            {
                Id = Guid.NewGuid(),
                Name = "24h SLA on Urgent Tickets",
                Description = "Automatically set a 24-hour SLA due date when an Urgent ticket is opened.",
                IsActive = true,
                TriggerType = "TicketUrgentCreated",
                ActionType = "SetTicketSla24h"
            });
            seeded = true;
        }
        if (!uow.EmailTemplates.FindByExpression(t => true).Any())
        {
            uow.EmailTemplates.Add(new EmailTemplate
            {
                Id = Guid.NewGuid(),
                Name = "Deal Proposal Follow-Up",
                Category = "Sales",
                Subject = "Following up on {{deal.title}} for {{account.name}}",
                Body = "Hi {{contact.name}},\n\nI wanted to follow up on our proposal for {{deal.title}} ({{deal.value}}). Let me know if you have any questions or would like to schedule a quick call.\n\nBest regards,\n{{user.name}}"
            });
            uow.EmailTemplates.Add(new EmailTemplate
            {
                Id = Guid.NewGuid(),
                Name = "Welcome New Customer",
                Category = "Onboarding",
                Subject = "Welcome to {{account.name}} — Next Steps",
                Body = "Hi {{contact.name}},\n\nThank you for partnering with us! We're excited to get {{account.name}} onboarded smoothly. Please reply with a good time for our kickoff call.\n\nWarmly,\n{{user.name}}"
            });
            seeded = true;
        }
        if (seeded)
        {
            await uow.Commit();
        }
    }
    catch (Exception ex)
    {
        var logger = services.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "An error occurred while migrating the database.");
        throw;
    }
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    app.UseHttpsRedirection();
}

app.UseExceptionHandler();
app.UseAuthentication();
app.UseAuthorization();

// Lightweight container health check endpoint
app.MapGet("/healthz", () => Results.Ok(new { status = "healthy" })).AllowAnonymous();

// Default-deny for all API controllers unless explicitly marked [AllowAnonymous]
app.MapControllers().RequireAuthorization();
app.MapHub<NotificationHub>("/hubs/notifications").RequireAuthorization();

app.MapFallbackToFile("/index.html").AllowAnonymous();

app.Run();
