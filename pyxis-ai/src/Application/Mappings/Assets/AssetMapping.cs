using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Assets;
using Pyxis.Domain.Spaces;

namespace Pyxis.Application.Assets;

public static class AssetMapping
{
    private const int MaxPurposes = 5;

    public static AssetDto Dto(this Asset x) =>
        new(x.Id, x.Code, x.Name, x.Type.ToString(), x.SerialNumber, x.HeightU, x.WeightKg,
            x.PurposeNames().ToArray(), x.Status.ToString(), x.ReceivedAtUtc, x.Version);

    public static ComponentDto Dto(this AssetComponent x) =>
        new(x.Id, x.AssetId, x.Slot, x.Name, x.Type.ToString(), x.SerialNumber, x.Quantity);

    public static RmaDto Dto(this RmaCase x) =>
        new(x.Id, x.AssetId, x.Reference, x.Reason, x.Status.ToString(), x.OpenedAtUtc, x.Resolution, x.ResolvedAtUtc, x.Version);

    public static AssetChangeDto Dto(this AssetChange x) =>
        new(x.Id, x.Action, x.Before.ToString(), x.After.ToString(), x.Detail, x.ActorId, x.AtUtc, x.CorrelationId);

    // Builds a fully validated asset from transport input; purposes are de-duplicated and stored in enum order.
    public static Asset ToAsset(this AssetInput input, DateTimeOffset receivedAtUtc)
    {
        Flow.Require(
            input.AllowedPurposes is { Length: >= 1 and <= MaxPurposes },
            ErrorCodes.AssetPurposeInvalid, "Choose 1–5 supported zone purposes.", ErrorKind.Validation);
        var purposes = input.AllowedPurposes
            .Select(x => Text.EnumValue<Purpose>(x, ErrorCodes.AssetPurposeInvalid))
            .Distinct().Order().Select(x => x.ToString());
        var type = Text.EnumValue<AssetType>(input.Type, ErrorCodes.AssetTypeInvalid);
        return new(input.Code, input.Name, type, input.SerialNumber, input.HeightU, input.WeightKg, Asset.JoinPurposes(purposes), receivedAtUtc);
    }
}
