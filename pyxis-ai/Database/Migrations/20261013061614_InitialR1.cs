using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Pyxis.Database.Migrations
{
    /// <inheritdoc />
    public partial class InitialR1 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "platform_audit");

            migrationBuilder.EnsureSchema(
                name: "sites");

            migrationBuilder.EnsureSchema(
                name: "racks");

            migrationBuilder.EnsureSchema(
                name: "spaces");

            migrationBuilder.CreateTable(
                name: "audit_events",
                schema: "platform_audit",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ActorId = table.Column<Guid>(type: "uuid", nullable: false),
                    ActorTenantId = table.Column<Guid>(type: "uuid", nullable: true),
                    Scope = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Action = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    ResourceId = table.Column<Guid>(type: "uuid", nullable: false),
                    AtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CorrelationId = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Outcome = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_audit_events", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "geo_regions",
                schema: "sites",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_geo_regions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "data_center_sites",
                schema: "sites",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Address = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    RegionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Status = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Criticality = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_data_center_sites", x => x.Id);
                    table.ForeignKey(
                        name: "FK_data_center_sites_geo_regions_RegionId",
                        column: x => x.RegionId,
                        principalSchema: "sites",
                        principalTable: "geo_regions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "continuity_plans",
                schema: "sites",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SiteId = table.Column<Guid>(type: "uuid", nullable: false),
                    Revision = table.Column<int>(type: "integer", nullable: false),
                    Summary = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    RecoveryContacts = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Procedure = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    ReviewedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ActorId = table.Column<Guid>(type: "uuid", nullable: false),
                    Status = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_continuity_plans", x => x.Id);
                    table.ForeignKey(
                        name: "FK_continuity_plans_data_center_sites_SiteId",
                        column: x => x.SiteId,
                        principalSchema: "sites",
                        principalTable: "data_center_sites",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "facilities",
                schema: "sites",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SiteId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_facilities", x => x.Id);
                    table.ForeignKey(
                        name: "FK_facilities_data_center_sites_SiteId",
                        column: x => x.SiteId,
                        principalSchema: "sites",
                        principalTable: "data_center_sites",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "site_responsibilities",
                schema: "sites",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SiteId = table.Column<Guid>(type: "uuid", nullable: false),
                    IdentityRef = table.Column<Guid>(type: "uuid", nullable: false),
                    DisplayName = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Function = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_site_responsibilities", x => x.Id);
                    table.ForeignKey(
                        name: "FK_site_responsibilities_data_center_sites_SiteId",
                        column: x => x.SiteId,
                        principalSchema: "sites",
                        principalTable: "data_center_sites",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "buildings",
                schema: "sites",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    FacilityId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_buildings", x => x.Id);
                    table.ForeignKey(
                        name: "FK_buildings_facilities_FacilityId",
                        column: x => x.FacilityId,
                        principalSchema: "sites",
                        principalTable: "facilities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "rooms",
                schema: "spaces",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BuildingId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_rooms", x => x.Id);
                    table.ForeignKey(
                        name: "FK_rooms_buildings_BuildingId",
                        column: x => x.BuildingId,
                        principalSchema: "sites",
                        principalTable: "buildings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "space_expansion_plans",
                schema: "spaces",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BuildingId = table.Column<Guid>(type: "uuid", nullable: false),
                    RoomCode = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    RoomName = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    ZoneCode = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    ZoneName = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Purpose = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    AreaM2 = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    TargetUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Status = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    AppliedRoomId = table.Column<Guid>(type: "uuid", nullable: true),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_space_expansion_plans", x => x.Id);
                    table.ForeignKey(
                        name: "FK_space_expansion_plans_buildings_BuildingId",
                        column: x => x.BuildingId,
                        principalSchema: "sites",
                        principalTable: "buildings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "zones",
                schema: "spaces",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RoomId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    Purpose = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    EnvironmentalClass = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    TemperatureMinC = table.Column<decimal>(type: "numeric(6,2)", precision: 6, scale: 2, nullable: true),
                    TemperatureMaxC = table.Column<decimal>(type: "numeric(6,2)", precision: 6, scale: 2, nullable: true),
                    HumidityMinPct = table.Column<decimal>(type: "numeric(6,2)", precision: 6, scale: 2, nullable: true),
                    HumidityMaxPct = table.Column<decimal>(type: "numeric(6,2)", precision: 6, scale: 2, nullable: true),
                    Aisle = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    AccessClass = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    RequiredPermission = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    AllowedRoles = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_zones", x => x.Id);
                    table.ForeignKey(
                        name: "FK_zones_rooms_RoomId",
                        column: x => x.RoomId,
                        principalSchema: "spaces",
                        principalTable: "rooms",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "racks",
                schema: "racks",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ZoneId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Name = table.Column<string>(type: "character varying(10000)", maxLength: 10000, nullable: false),
                    HeightU = table.Column<int>(type: "integer", nullable: false),
                    WeightLimitKg = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_racks", x => x.Id);
                    table.CheckConstraint("ck_rack_height", "\"HeightU\" BETWEEN 1 AND 60");
                    table.ForeignKey(
                        name: "FK_racks_zones_ZoneId",
                        column: x => x.ZoneId,
                        principalSchema: "spaces",
                        principalTable: "zones",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "rack_placements",
                schema: "racks",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RackId = table.Column<Guid>(type: "uuid", nullable: false),
                    AssetId = table.Column<Guid>(type: "uuid", nullable: false),
                    StartU = table.Column<int>(type: "integer", nullable: false),
                    HeightU = table.Column<int>(type: "integer", nullable: false),
                    WeightKg = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: true),
                    InstalledAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_rack_placements", x => x.Id);
                    table.CheckConstraint("ck_placement_range", "\"StartU\" >= 1 AND \"HeightU\" >= 1 AND (\"WeightKg\" IS NULL OR \"WeightKg\" >= 0)");
                    table.ForeignKey(
                        name: "FK_rack_placements_racks_RackId",
                        column: x => x.RackId,
                        principalSchema: "racks",
                        principalTable: "racks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "rack_reservations",
                schema: "racks",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RackId = table.Column<Guid>(type: "uuid", nullable: false),
                    StartU = table.Column<int>(type: "integer", nullable: false),
                    HeightU = table.Column<int>(type: "integer", nullable: false),
                    FromUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UntilUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ActorId = table.Column<Guid>(type: "uuid", nullable: false),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: true),
                    OwnerScope = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    RequestKey = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Status = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_rack_reservations", x => x.Id);
                    table.CheckConstraint("ck_reservation_owner", "(\"OwnerScope\" = 'Tenant' AND \"TenantId\" IS NOT NULL) OR (\"OwnerScope\" = 'Platform' AND \"TenantId\" IS NULL)");
                    table.CheckConstraint("ck_reservation_range", "\"StartU\" >= 1 AND \"HeightU\" >= 1 AND \"FromUtc\" < \"UntilUtc\"");
                    table.ForeignKey(
                        name: "FK_rack_reservations_racks_RackId",
                        column: x => x.RackId,
                        principalSchema: "racks",
                        principalTable: "racks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "uq_buildings_code",
                schema: "sites",
                table: "buildings",
                columns: new[] { "FacilityId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_continuity_plans_SiteId_Revision",
                schema: "sites",
                table: "continuity_plans",
                columns: new[] { "SiteId", "Revision" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_data_center_sites_RegionId",
                schema: "sites",
                table: "data_center_sites",
                column: "RegionId");

            migrationBuilder.CreateIndex(
                name: "uq_sites_code",
                schema: "sites",
                table: "data_center_sites",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_facilities_code",
                schema: "sites",
                table: "facilities",
                columns: new[] { "SiteId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_regions_code",
                schema: "sites",
                table: "geo_regions",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_rack_placements_RackId_StartU",
                schema: "racks",
                table: "rack_placements",
                columns: new[] { "RackId", "StartU" });

            migrationBuilder.CreateIndex(
                name: "uq_asset_placement",
                schema: "racks",
                table: "rack_placements",
                column: "AssetId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_rack_reservations_RackId_StartU",
                schema: "racks",
                table: "rack_reservations",
                columns: new[] { "RackId", "StartU" });

            migrationBuilder.CreateIndex(
                name: "IX_rack_reservations_TenantId_Status",
                schema: "racks",
                table: "rack_reservations",
                columns: new[] { "TenantId", "Status" });

            migrationBuilder.CreateIndex(
                name: "uq_reservation_request_key",
                schema: "racks",
                table: "rack_reservations",
                columns: new[] { "ActorId", "RequestKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_racks_code",
                schema: "racks",
                table: "racks",
                columns: new[] { "ZoneId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_rooms_code",
                schema: "spaces",
                table: "rooms",
                columns: new[] { "BuildingId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_site_responsibilities_SiteId_IdentityRef",
                schema: "sites",
                table: "site_responsibilities",
                columns: new[] { "SiteId", "IdentityRef" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_space_expansion_plans_BuildingId",
                schema: "spaces",
                table: "space_expansion_plans",
                column: "BuildingId");

            migrationBuilder.CreateIndex(
                name: "uq_zones_code",
                schema: "spaces",
                table: "zones",
                columns: new[] { "RoomId", "Code" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "audit_events",
                schema: "platform_audit");

            migrationBuilder.DropTable(
                name: "continuity_plans",
                schema: "sites");

            migrationBuilder.DropTable(
                name: "rack_placements",
                schema: "racks");

            migrationBuilder.DropTable(
                name: "rack_reservations",
                schema: "racks");

            migrationBuilder.DropTable(
                name: "site_responsibilities",
                schema: "sites");

            migrationBuilder.DropTable(
                name: "space_expansion_plans",
                schema: "spaces");

            migrationBuilder.DropTable(
                name: "racks",
                schema: "racks");

            migrationBuilder.DropTable(
                name: "zones",
                schema: "spaces");

            migrationBuilder.DropTable(
                name: "rooms",
                schema: "spaces");

            migrationBuilder.DropTable(
                name: "buildings",
                schema: "sites");

            migrationBuilder.DropTable(
                name: "facilities",
                schema: "sites");

            migrationBuilder.DropTable(
                name: "data_center_sites",
                schema: "sites");

            migrationBuilder.DropTable(
                name: "geo_regions",
                schema: "sites");
        }
    }
}
