import type { AssetDto, ComponentDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { numberOf } from '../../shared/forms/values';
import { ActionButton } from '../../shared/ui/ActionButton';
import { ActionForm } from '../../shared/ui/ActionForm';
import { options } from '../../shared/forms/fields';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel } from '../../shared/ui/Layout';

export function ComponentsTab({ asset, manage }: { asset: AssetDto; manage: boolean }) {
  const id = asset.id;
  const components = useApi<ComponentDto[]>(`/assets/${id}/components`);
  const command = useCommand();
  return (
    <Panel title="Komponentni inventar">
      <ErrorNotice error={components.error} />
      <div className="table-frame">
        <table aria-label="Komponente servera">
          <thead>
            <tr>
              <th>Slot</th>
              <th>Komponenta</th>
              <th>Tip</th>
              <th>Serijski broj</th>
              <th>Komada</th>
              <th>Akcija</th>
            </tr>
          </thead>
          <tbody>
            {components.data?.map((c) => (
              <tr key={c.id}>
                <td className="code">{c.slot}</td>
                <td>{c.name}</td>
                <td>{c.type}</td>
                <td className="code">{c.serialNumber ?? '—'}</td>
                <td>{c.quantity}</td>
                <td>
                  <ActionButton
                    disabled={!manage || !['Received', 'Maintenance'].includes(asset.status)}
                    confirm="Ukloniti komponentu iz inventara?"
                    action={() => command(`/assets/${id}/components/${c.id}`, 'DELETE')}
                  >
                    Ukloni
                  </ActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ActionForm
        collapsible
        title="Nova komponenta"
        submit="Dodaj komponentu"
        disabled={
          !manage ||
          !['Server', 'GpuServer'].includes(asset.type) ||
          !['Received', 'Maintenance'].includes(asset.status)
        }
        fields={[
          { name: 'slot', label: 'Slot komponente' },
          { name: 'name', label: 'Naziv komponente' },
          {
            name: 'type',
            label: 'Vrsta komponente',
            options: options('Cpu', 'Gpu', 'Memory', 'Disk', 'Network', 'Other'),
          },
          { name: 'serialNumber', label: 'Serijski broj komponente', required: false },
          {
            name: 'quantity',
            label: 'Količina',
            type: 'number',
            min: 1,
            max: 1024,
            step: '1',
            value: '1',
          },
        ]}
        onSubmit={(v) =>
          command(`/assets/${id}/components`, 'POST', {
            ...v,
            serialNumber: v.serialNumber?.trim() || null,
            quantity: numberOf(v, 'quantity'),
          })
        }
      />
      <p className="empty">
        Komponente se menjaju pri prijemu ili tokom održavanja servera. Masa uređaja obuhvata
        celokupnu opremu.
      </p>
    </Panel>
  );
}
