import type {
  AssetDto,
  PhysicalAssetLocation,
  PlacementTargetDto,
} from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { numberOf } from '../../shared/forms/values';
import { ActionForm } from '../../shared/ui/ActionForm';
import { options } from '../../shared/forms/fields';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel } from '../../shared/ui/Layout';
import { AssetInventoryForm } from './AssetInventoryForm';

// Transitions offered here mirror the server's lifecycle rules; the server remains the authority.
export function LifecycleTab({
  asset,
  location,
  manage,
}: {
  asset: AssetDto;
  location: PhysicalAssetLocation | null | undefined;
  manage: boolean;
}) {
  const id = asset.id;
  const targets = useApi<PlacementTargetDto[]>('/assets/placement-targets');
  const command = useCommand();
  const targetOptions = targets.data?.map((t) => ({ value: t.id, label: t.label })) ?? [];
  return (
    <div className="columns">
      <Panel title="Operativne promene">
        <ErrorNotice error={targets.error} />
        <AssetInventoryForm
          key={`metadata-${asset.version}`}
          asset={asset}
          disabled={!manage || asset.status === 'Decommissioned'}
          onSubmit={(input) => command(`/assets/${id}`, 'PUT', input)}
        />

        {asset.status === 'Received' && (
          <ActionForm
            collapsible
            title="Instalacija opreme"
            submit="Instaliraj opremu"
            disabled={!manage}
            fields={[
              { name: 'rackId', label: 'Ciljni rack', options: targetOptions },
              {
                name: 'startU',
                label: 'Početni U',
                type: 'number',
                min: 1,
                max: 60,
                step: '1',
              },
            ]}
            onSubmit={(v) =>
              command(`/assets/${id}/install`, 'POST', {
                rackId: v.rackId,
                startU: numberOf(v, 'startU'),
                reservationId: null,
              })
            }
          />
        )}
        {location && (
          <>
            <ActionForm
              collapsible
              key={`status-${asset.version}`}
              title="Operativni status"
              submit="Sačuvaj status opreme"
              disabled={!manage}
              fields={[
                {
                  name: 'status',
                  label: 'Novi operativni status',
                  options: options('Operational', 'Maintenance'),
                },
              ]}
              onSubmit={(v) =>
                command(`/assets/${id}/status`, 'PUT', { ...v, version: asset.version })
              }
            />
            <ActionForm
              collapsible
              title="Premeštanje opreme"
              submit="Premesti uređaj"
              disabled={!manage}
              fields={[
                { name: 'targetRackId', label: 'Novi rack', options: targetOptions },
                {
                  name: 'targetStartU',
                  label: 'Nova početna U pozicija',
                  type: 'number',
                  min: 1,
                  max: 60,
                  step: '1',
                },
              ]}
              onSubmit={(v) =>
                command(`/assets/${id}/move`, 'POST', {
                  targetRackId: v.targetRackId,
                  targetStartU: numberOf(v, 'targetStartU'),
                })
              }
            />
          </>
        )}
        {!manage && (
          <p className="empty">
            Prikaz je dostupan; promene zahtevaju pravo za upravljanje opremom.
          </p>
        )}
      </Panel>
      <Panel title="Povlačenje i dekomisija">
        {!['Retired', 'Decommissioned', 'InRepair'].includes(asset.status) && (
          <ActionForm
            collapsible
            key={`retire-${asset.version}`}
            title="Povlačenje opreme"
            submit="Povuci opremu"
            disabled={!manage}
            fields={[{ name: 'reason', label: 'Razlog povlačenja', type: 'textarea' }]}
            onSubmit={(v) =>
              command(`/assets/${id}/retire`, 'POST', { ...v, version: asset.version })
            }
          />
        )}
        {asset.status === 'Retired' && (
          <ActionForm
            collapsible
            key={asset.version}
            title="Dekomisija opreme"
            submit="Potvrdi dekomisiju"
            disabled={!manage}
            fields={[{ name: 'reason', label: 'Razlog dekomisije', type: 'textarea' }]}
            onSubmit={(v) =>
              command(`/assets/${id}/decommission`, 'POST', { ...v, version: asset.version })
            }
          />
        )}
        <p className="empty">
          Povlačenje oslobađa fizičko mesto. Dekomisija je završno stanje; istorija se čuva.
        </p>
      </Panel>
    </div>
  );
}
