using Pyxis.Contracts;
using Pyxis.Domain.Racks;

namespace Pyxis.Application.Racks;

// Projects one rack at an instant: placements are permanent, reservations count only while their window is open.
public sealed class RackLayoutReader(IRacksRepository repo, IAssetCatalogPort assets)
{
    private const int SingleRack = 1;

    public async Task<RackLayoutDto> Layout(Rack rack, DateTimeOffset atUtc, bool parentOperational, CancellationToken ct)
    {
        var placements = await repo.Placements(rack.Id, ct);
        var reservations = await CurrentReservations(rack, atUtc, ct);
        var names = await AssetNames(placements, ct);
        var isOperational = rack.IsActive && parentOperational;
        // U1 is at the bottom, so rows are listed top-down the way a rack is read.
        var rows = Enumerable.Range(1, rack.HeightU).Reverse()
            .Select(u => Row(u, placements, reservations, names, isOperational))
            .ToArray();
        return new(
            rack.Dto(), Capacity(rack, placements, reservations, isOperational, atUtc), rows,
            placements.Select(x => x.Dto()).ToArray(), reservations.Select(x => x.Dto()).ToArray());
    }

    public async Task<CapacityDto> Capacity(Rack rack, DateTimeOffset atUtc, bool parentOperational, CancellationToken ct)
    {
        var placements = await repo.Placements(rack.Id, ct);
        var reservations = await CurrentReservations(rack, atUtc, ct);
        return Capacity(rack, placements, reservations, rack.IsActive && parentOperational, atUtc);
    }

    private async Task<IReadOnlyList<RackReservation>> CurrentReservations(Rack rack, DateTimeOffset atUtc, CancellationToken ct) =>
        (await repo.CurrentReservations(rack.Id, atUtc, ct)).Where(x => x.IsConfirmed && x.Window().Contains(atUtc)).ToArray();

    // Free space in a rack that cannot accept equipment is reported as blocked, never as available.
    private static CapacityDto Capacity(
        Rack rack, IReadOnlyList<RackPlacement> placements, IReadOnlyList<RackReservation> reservations, bool isOperational, DateTimeOffset atUtc)
    {
        var occupied = placements.Sum(x => x.HeightU);
        var reserved = reservations.Sum(x => x.HeightU);
        var free = rack.HeightU - occupied - reserved;
        return new(
            rack.HeightU, occupied, reserved, isOperational ? free : 0, SingleRack, atUtc,
            DataCompleteness.Complete, isOperational ? 0 : free);
    }

    private static URowDto Row(
        int u, IReadOnlyList<RackPlacement> placements, IReadOnlyList<RackReservation> reservations,
        IReadOnlyDictionary<Guid, string> names, bool isOperational)
    {
        var placement = placements.FirstOrDefault(x => x.Occupies(u));
        if (placement is not null)
        {
            var name = names.GetValueOrDefault(placement.AssetId, $"Asset {ShortId(placement.AssetId)}");
            return new(u, URowState.Occupied, placement.Id, $"{name} · U{placement.StartU}–U{placement.EndU}");
        }
        var reservation = reservations.FirstOrDefault(x => x.Occupies(u));
        if (reservation is not null)
            return new(u, URowState.Reserved, reservation.Id, $"Reserved · U{reservation.StartU}–U{reservation.EndU}");
        return isOperational
            ? new(u, URowState.Free, null, "Available")
            : new(u, URowState.Blocked, null, "Infrastructure is inactive");
    }

    // A catalog outage degrades the label only; the occupancy itself comes from rack data and stays exact.
    private async Task<IReadOnlyDictionary<Guid, string>> AssetNames(IReadOnlyList<RackPlacement> placements, CancellationToken ct)
    {
        var names = new Dictionary<Guid, string>();
        foreach (var placement in placements)
        {
            try
            {
                var asset = await assets.Find(placement.AssetId, ct);
                if (asset is not null)
                    names[placement.AssetId] = asset.Name;
            }
            catch (AppFault fault) when (fault.Error.Kind == ErrorKind.Unavailable)
            {
                names[placement.AssetId] = $"Name unavailable · {ShortId(placement.AssetId)}";
            }
        }
        return names;
    }

    private static string ShortId(Guid id) => id.ToString()[..8];
}
