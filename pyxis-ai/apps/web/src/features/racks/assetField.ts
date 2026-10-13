import type { AssetPlacementContract } from '../../shared/api/contracts';
import type { Field } from '../../shared/ui/ActionForm';

// With development auth the asset is picked from the catalog; otherwise the operator types its identifier.
export function assetField(catalog: AssetPlacementContract[] | undefined): Field {
  return {
    name: 'assetId',
    label: 'Asset opreme',
    ...(__DEVELOPMENT_DEMO__
      ? {
          options:
            catalog?.map((a) => ({
              value: a.assetId,
              label: `${a.name} · ${a.heightU}U / ${a.weightKg ?? '?'}kg · ${a.lifecycleStatus}`,
            })) ?? [],
        }
      : {}),
  };
}
