import type { RackDto } from '../../shared/api/contracts';
import { useCommand } from '../../shared/api/hooks';
import { numberOf, optionalNumber } from '../../shared/forms/values';
import { ActionForm } from '../../shared/ui/ActionForm';
import { Panel } from '../../shared/ui/Layout';

export function RackDetailsPanel({ rack, canManage }: { rack: RackDto; canManage: boolean }) {
  const command = useCommand();
  return (
    <Panel title="Podaci rack-a">
      <ActionForm
        collapsible
        key={rack.version}
        title="Izmena rack-a"
        submit="Sačuvaj rack"
        disabled={!canManage}
        fields={[
          { name: 'name', label: 'Naziv rack-a', value: rack.name },
          {
            name: 'heightU',
            label: 'Visina rack-a (U)',
            value: String(rack.heightU),
            type: 'number',
            min: 1,
            max: 60,
            step: '1',
          },
          {
            name: 'weightLimitKg',
            label: 'Limit mase (kg)',
            value: String(rack.weightLimitKg ?? ''),
            type: 'number',
            min: 0.01,
            step: '0.01',
            required: false,
          },
        ]}
        onSubmit={(v) =>
          command(`/racks/${rack.id}`, 'PUT', {
            code: rack.code,
            ...v,
            heightU: numberOf(v, 'heightU'),
            weightLimitKg: optionalNumber(v, 'weightLimitKg'),
            version: rack.version,
          })
        }
      />
    </Panel>
  );
}
