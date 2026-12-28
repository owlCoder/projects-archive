import type { AssetPlacementContract, RackLayoutDto } from '../../shared/api/contracts';
import { useCommand } from '../../shared/api/hooks';
import { numberOf } from '../../shared/forms/values';
import { ActionForm } from '../../shared/ui/ActionForm';
import { Panel } from '../../shared/ui/Layout';
import { assetField } from './assetField';

export function PlacementsPanel({
  layout,
  catalog,
  canManage,
}: {
  layout: RackLayoutDto;
  catalog: AssetPlacementContract[] | undefined;
  canManage: boolean;
}) {
  const command = useCommand();
  const rack = layout.rack;
  return (
    <Panel title="Fizički položaji opreme">
      <table>
        <thead>
          <tr>
            <th>Oprema</th>
            <th>Opseg</th>
            <th>Masa</th>
          </tr>
        </thead>
        <tbody>
          {layout.placements.map((p) => (
            <tr key={p.id}>
              <td>{catalog?.find((x) => x.assetId === p.assetId)?.name ?? p.assetId}</td>
              <td>
                U{p.startU}–U{p.startU + p.heightU - 1}
              </td>
              <td>{p.weightKg ?? '?'} kg</td>
            </tr>
          ))}
        </tbody>
      </table>
      {layout.placements.map((p) => (
        <ActionForm
          collapsible
          key={p.id}
          title={`Premeštanje U${p.startU}–U${p.startU + p.heightU - 1}`}
          submit="Premesti opremu"
          disabled={!canManage}
          fields={[
            { name: 'targetRackId', label: 'ID ciljnog rack-a' },
            {
              name: 'targetStartU',
              label: 'Početni U cilja',
              type: 'number',
              min: 1,
              max: 60,
              step: '1',
            },
          ]}
          onSubmit={(v) =>
            command(`/rack-placements/${p.id}/move`, 'POST', {
              ...v,
              targetStartU: numberOf(v, 'targetStartU'),
            })
          }
        />
      ))}
      <ActionForm
        collapsible
        title="Instalacija opreme"
        submit="Instaliraj opremu"
        disabled={!canManage}
        fields={[
          assetField(catalog),
          {
            name: 'startU',
            label: 'Početni U instalacije',
            type: 'number',
            min: 1,
            max: rack.heightU,
            step: '1',
            value: '1',
          },
          {
            name: 'reservationId',
            label: 'Rezervacija za instalaciju (opciono)',
            required: false,
            options: layout.reservations
              .filter((x) => x.status === 'Confirmed')
              .map((x) => ({
                value: x.id,
                label: `U${x.startU}–U${x.startU + x.heightU - 1} · ${new Date(x.fromUtc).toLocaleString('sr-Latn')}`,
              })),
          },
        ]}
        onSubmit={(v) =>
          command(`/racks/${rack.id}/placements`, 'POST', {
            assetId: v.assetId,
            startU: numberOf(v, 'startU'),
            reservationId: v.reservationId || null,
          })
        }
      />
    </Panel>
  );
}
