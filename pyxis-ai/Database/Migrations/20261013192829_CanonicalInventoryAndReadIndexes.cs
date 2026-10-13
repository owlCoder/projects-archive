using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Pyxis.Database.Migrations
{
    /// <inheritdoc />
    public partial class CanonicalInventoryAndReadIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("SELECT pg_advisory_xact_lock(2026101301)");
            migrationBuilder.Sql("""
                UPDATE assets.assets SET "Code" = upper("Code"), "Version" = "Version" + 1
                WHERE "Code" <> upper("Code");
                """);
            migrationBuilder.CreateIndex(
                name: "ix_reservation_active_window",
                schema: "racks",
                table: "rack_reservations",
                columns: new[] { "RackId", "Status", "FromUtc", "UntilUtc" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_reservation_active_window",
                schema: "racks",
                table: "rack_reservations");
        }
    }
}
