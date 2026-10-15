using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Pyxis.Database.Migrations
{
    /// <inheritdoc />
    public partial class AssetsLifecycle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "assets");

            migrationBuilder.CreateTable(
                name: "assets",
                schema: "assets",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Type = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    SerialNumber = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    HeightU = table.Column<int>(type: "integer", nullable: false),
                    WeightKg = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    AllowedPurposes = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    ReceivedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    OwnerTenantId = table.Column<Guid>(type: "uuid", nullable: true),
                    Status = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_assets", x => x.Id);
                    table.CheckConstraint("ck_asset_dimensions", "\"HeightU\" BETWEEN 1 AND 60 AND (\"WeightKg\" IS NULL OR \"WeightKg\" >= 0)");
                });

            migrationBuilder.CreateTable(
                name: "asset_changes",
                schema: "assets",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AssetId = table.Column<Guid>(type: "uuid", nullable: false),
                    Action = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Before = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    After = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Detail = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    ActorId = table.Column<Guid>(type: "uuid", nullable: false),
                    AtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CorrelationId = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_asset_changes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_asset_changes_assets_AssetId",
                        column: x => x.AssetId,
                        principalSchema: "assets",
                        principalTable: "assets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "asset_components",
                schema: "assets",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AssetId = table.Column<Guid>(type: "uuid", nullable: false),
                    Slot = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Type = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    SerialNumber = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    Quantity = table.Column<int>(type: "integer", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_asset_components", x => x.Id);
                    table.ForeignKey(
                        name: "FK_asset_components_assets_AssetId",
                        column: x => x.AssetId,
                        principalSchema: "assets",
                        principalTable: "assets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "rma_cases",
                schema: "assets",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AssetId = table.Column<Guid>(type: "uuid", nullable: false),
                    Reference = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Reason = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    OpenedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Status = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Resolution = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: true),
                    ResolvedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_rma_cases", x => x.Id);
                    table.ForeignKey(
                        name: "FK_rma_cases_assets_AssetId",
                        column: x => x.AssetId,
                        principalSchema: "assets",
                        principalTable: "assets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_asset_changes_AssetId_AtUtc",
                schema: "assets",
                table: "asset_changes",
                columns: new[] { "AssetId", "AtUtc" });

            migrationBuilder.CreateIndex(
                name: "uq_component_serial",
                schema: "assets",
                table: "asset_components",
                column: "SerialNumber",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_component_slot",
                schema: "assets",
                table: "asset_components",
                columns: new[] { "AssetId", "Slot" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_assets_code",
                schema: "assets",
                table: "assets",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_assets_serial",
                schema: "assets",
                table: "assets",
                column: "SerialNumber",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_rma_active_asset",
                schema: "assets",
                table: "rma_cases",
                column: "AssetId",
                unique: true,
                filter: "\"Status\" <> 'Resolved'");

            migrationBuilder.CreateIndex(
                name: "uq_rma_reference",
                schema: "assets",
                table: "rma_cases",
                column: "Reference",
                unique: true);

            // Preserve pre-R1-04 physical snapshots before enforcing the new asset FK.
            migrationBuilder.Sql("""
                INSERT INTO assets.assets ("Id", "Code", "Name", "Type", "SerialNumber", "HeightU", "WeightKg", "AllowedPurposes", "ReceivedAtUtc", "OwnerTenantId", "Status", "Version")
                SELECT p."AssetId", 'LEGACY-' || replace(p."AssetId"::text, '-', ''),
                    CASE p."AssetId"::text WHEN 'a0000000-0000-0000-0000-000000000001' THEN 'Asset-S1'
                        WHEN 'a0000000-0000-0000-0000-000000000002' THEN 'Network switch'
                        WHEN 'a0000000-0000-0000-0000-000000000003' THEN 'Tenant-B server' ELSE 'Migrated placement' END,
                    'Other', NULL, p."HeightU", p."WeightKg",
                    CASE WHEN p."AssetId"::text IN ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003') THEN 'IT,Mixed'
                        WHEN p."AssetId"::text = 'a0000000-0000-0000-0000-000000000002' THEN 'IT,Network,Mixed' ELSE z."Purpose" END,
                    p."InstalledAtUtc", p."TenantId", 'Installed', 1
                FROM racks.rack_placements p JOIN racks.racks r ON r."Id" = p."RackId"
                    JOIN spaces.zones z ON z."Id" = r."ZoneId";
                """);

            migrationBuilder.AddForeignKey(
                name: "FK_rack_placements_assets_AssetId",
                schema: "racks",
                table: "rack_placements",
                column: "AssetId",
                principalSchema: "assets",
                principalTable: "assets",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_rack_placements_assets_AssetId",
                schema: "racks",
                table: "rack_placements");

            migrationBuilder.DropTable(
                name: "asset_changes",
                schema: "assets");

            migrationBuilder.DropTable(
                name: "asset_components",
                schema: "assets");

            migrationBuilder.DropTable(
                name: "rma_cases",
                schema: "assets");

            migrationBuilder.DropTable(
                name: "assets",
                schema: "assets");
        }
    }
}
