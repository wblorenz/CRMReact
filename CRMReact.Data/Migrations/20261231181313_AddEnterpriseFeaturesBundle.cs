using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CRMReact.Server.Migrations;

/// <inheritdoc />
public partial class _20261231181313_AddEnterpriseFeaturesBundle : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "Currency",
            table: "Deals",
            type: "TEXT",
            maxLength: 10,
            nullable: false,
            defaultValue: "USD");

        migrationBuilder.CreateTable(
            name: "Attachments",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "TEXT", nullable: false),
                FileName = table.Column<string>(type: "TEXT", maxLength: 260, nullable: false),
                ContentType = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                SizeBytes = table.Column<long>(type: "INTEGER", nullable: false),
                StoredFileName = table.Column<string>(type: "TEXT", maxLength: 260, nullable: false),
                AccountId = table.Column<Guid>(type: "TEXT", nullable: true),
                ContactId = table.Column<Guid>(type: "TEXT", nullable: true),
                DealId = table.Column<Guid>(type: "TEXT", nullable: true),
                TicketId = table.Column<Guid>(type: "TEXT", nullable: true),
                CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                CreatedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Attachments", x => x.Id);
                table.ForeignKey(
                    name: "FK_Attachments_Accounts_AccountId",
                    column: x => x.AccountId,
                    principalTable: "Accounts",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
                table.ForeignKey(
                    name: "FK_Attachments_Contacts_ContactId",
                    column: x => x.ContactId,
                    principalTable: "Contacts",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
                table.ForeignKey(
                    name: "FK_Attachments_Deals_DealId",
                    column: x => x.DealId,
                    principalTable: "Deals",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
                table.ForeignKey(
                    name: "FK_Attachments_Tickets_TicketId",
                    column: x => x.TicketId,
                    principalTable: "Tickets",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
            });

        migrationBuilder.CreateTable(
            name: "AuditLogs",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "TEXT", nullable: false),
                EntityType = table.Column<string>(type: "TEXT", maxLength: 80, nullable: false),
                EntityId = table.Column<Guid>(type: "TEXT", nullable: false),
                Action = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                FieldName = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false),
                OldValue = table.Column<string>(type: "TEXT", maxLength: 1000, nullable: true),
                NewValue = table.Column<string>(type: "TEXT", maxLength: 1000, nullable: true),
                ChangedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true),
                ChangedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                CreatedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AuditLogs", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "AutomationRules",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "TEXT", nullable: false),
                Name = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                Description = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                IsActive = table.Column<bool>(type: "INTEGER", nullable: false),
                TriggerType = table.Column<string>(type: "TEXT", maxLength: 60, nullable: false),
                ActionType = table.Column<string>(type: "TEXT", maxLength: 60, nullable: false),
                ActionConfigJson = table.Column<string>(type: "TEXT", maxLength: 2000, nullable: true),
                CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                CreatedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AutomationRules", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "EmailTemplates",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "TEXT", nullable: false),
                Name = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                Category = table.Column<string>(type: "TEXT", maxLength: 60, nullable: false),
                Subject = table.Column<string>(type: "TEXT", maxLength: 250, nullable: false),
                Body = table.Column<string>(type: "TEXT", maxLength: 8000, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                CreatedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_EmailTemplates", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "LoginHistories",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "TEXT", nullable: false),
                UserId = table.Column<Guid>(type: "TEXT", nullable: true),
                Username = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                IpAddress = table.Column<string>(type: "TEXT", maxLength: 100, nullable: true),
                UserAgent = table.Column<string>(type: "TEXT", maxLength: 400, nullable: true),
                AuthMethod = table.Column<string>(type: "TEXT", maxLength: 40, nullable: false),
                Succeeded = table.Column<bool>(type: "INTEGER", nullable: false),
                CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                CreatedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_LoginHistories", x => x.Id);
                table.ForeignKey(
                    name: "FK_LoginHistories_Users_UserId",
                    column: x => x.UserId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
            });

        migrationBuilder.CreateTable(
            name: "Notifications",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "TEXT", nullable: false),
                UserId = table.Column<Guid>(type: "TEXT", nullable: false),
                Title = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false),
                Message = table.Column<string>(type: "TEXT", maxLength: 1000, nullable: false),
                Type = table.Column<string>(type: "TEXT", maxLength: 40, nullable: false),
                Link = table.Column<string>(type: "TEXT", maxLength: 300, nullable: true),
                IsRead = table.Column<bool>(type: "INTEGER", nullable: false),
                CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                CreatedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Notifications", x => x.Id);
                table.ForeignKey(
                    name: "FK_Notifications_Users_UserId",
                    column: x => x.UserId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "Products",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "TEXT", nullable: false),
                Name = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                Sku = table.Column<string>(type: "TEXT", maxLength: 60, nullable: true),
                Description = table.Column<string>(type: "TEXT", maxLength: 1000, nullable: true),
                UnitPrice = table.Column<decimal>(type: "TEXT", precision: 18, scale: 2, nullable: false),
                Currency = table.Column<string>(type: "TEXT", maxLength: 10, nullable: false),
                BillingCycle = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                IsActive = table.Column<bool>(type: "INTEGER", nullable: false),
                CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                CreatedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Products", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "DealLineItems",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "TEXT", nullable: false),
                DealId = table.Column<Guid>(type: "TEXT", nullable: false),
                ProductId = table.Column<Guid>(type: "TEXT", nullable: true),
                Description = table.Column<string>(type: "TEXT", maxLength: 250, nullable: false),
                Quantity = table.Column<decimal>(type: "TEXT", precision: 18, scale: 2, nullable: false),
                UnitPrice = table.Column<decimal>(type: "TEXT", precision: 18, scale: 2, nullable: false),
                DiscountPercent = table.Column<decimal>(type: "TEXT", precision: 5, scale: 2, nullable: false),
                LineTotal = table.Column<decimal>(type: "TEXT", precision: 18, scale: 2, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                CreatedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_DealLineItems", x => x.Id);
                table.ForeignKey(
                    name: "FK_DealLineItems_Deals_DealId",
                    column: x => x.DealId,
                    principalTable: "Deals",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_DealLineItems_Products_ProductId",
                    column: x => x.ProductId,
                    principalTable: "Products",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
            });

        migrationBuilder.CreateIndex(
            name: "IX_Attachments_AccountId",
            table: "Attachments",
            column: "AccountId");

        migrationBuilder.CreateIndex(
            name: "IX_Attachments_ContactId",
            table: "Attachments",
            column: "ContactId");

        migrationBuilder.CreateIndex(
            name: "IX_Attachments_DealId",
            table: "Attachments",
            column: "DealId");

        migrationBuilder.CreateIndex(
            name: "IX_Attachments_TicketId",
            table: "Attachments",
            column: "TicketId");

        migrationBuilder.CreateIndex(
            name: "IX_AuditLogs_EntityType_EntityId_ChangedAt",
            table: "AuditLogs",
            columns: new[] { "EntityType", "EntityId", "ChangedAt" });

        migrationBuilder.CreateIndex(
            name: "IX_DealLineItems_DealId",
            table: "DealLineItems",
            column: "DealId");

        migrationBuilder.CreateIndex(
            name: "IX_DealLineItems_ProductId",
            table: "DealLineItems",
            column: "ProductId");

        migrationBuilder.CreateIndex(
            name: "IX_LoginHistories_UserId_CreatedAt",
            table: "LoginHistories",
            columns: new[] { "UserId", "CreatedAt" });

        migrationBuilder.CreateIndex(
            name: "IX_Notifications_UserId_IsRead_CreatedAt",
            table: "Notifications",
            columns: new[] { "UserId", "IsRead", "CreatedAt" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "Attachments");

        migrationBuilder.DropTable(
            name: "AuditLogs");

        migrationBuilder.DropTable(
            name: "AutomationRules");

        migrationBuilder.DropTable(
            name: "DealLineItems");

        migrationBuilder.DropTable(
            name: "EmailTemplates");

        migrationBuilder.DropTable(
            name: "LoginHistories");

        migrationBuilder.DropTable(
            name: "Notifications");

        migrationBuilder.DropTable(
            name: "Products");

        migrationBuilder.DropColumn(
            name: "Currency",
            table: "Deals");
    }
}
