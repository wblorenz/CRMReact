using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CRMReact.Server.Migrations;

/// <inheritdoc />
public partial class _20261210122513_AddTwoFactorAuth : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<long>(
            name: "LastTotpTimeStep",
            table: "Users",
            type: "INTEGER",
            nullable: true);

        migrationBuilder.AddColumn<bool>(
            name: "TwoFactorEnabled",
            table: "Users",
            type: "INTEGER",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<string>(
            name: "TwoFactorRecoveryCodes",
            table: "Users",
            type: "TEXT",
            maxLength: 2000,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "TwoFactorSecret",
            table: "Users",
            type: "TEXT",
            maxLength: 500,
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "LastTotpTimeStep",
            table: "Users");

        migrationBuilder.DropColumn(
            name: "TwoFactorEnabled",
            table: "Users");

        migrationBuilder.DropColumn(
            name: "TwoFactorRecoveryCodes",
            table: "Users");

        migrationBuilder.DropColumn(
            name: "TwoFactorSecret",
            table: "Users");
    }
}
