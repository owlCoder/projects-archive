import type { RegionDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { usePermissions } from '../../shared/auth/usePermissions';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Header } from '../../shared/ui/Layout';
import { ActionForm } from '../../shared/ui/ActionForm';
import { ActionButton } from '../../shared/ui/ActionButton';

export function RegionsPage() {
  const regions = useApi<RegionDto[]>('/regions');
  const command = useCommand();
  const canManage = usePermissions().includes(Permissions.infrastructureManage);
  return (
    <>
      <Header eyebrow="Katalog / Geografski regioni" title="Geografski regioni" />
      <ErrorNotice error={regions.error} />
      <Panel title="Katalog regiona">
        <table>
          <thead>
            <tr>
              <th>Kod</th>
              <th>Naziv</th>
              <th>Akcija</th>
            </tr>
          </thead>
          <tbody>
            {regions.data?.map((x) => (
              <tr key={x.id}>
                <td className="code">{x.code}</td>
                <td>{x.name}</td>
                <td>
                  {canManage && (
                    <ActionButton
                      confirm="Obrisati region? Region sa lokacijama se ne može obrisati."
                      action={() => command(`/regions/${x.id}`, 'DELETE')}
                    >
                      Obriši prazan region
                    </ActionButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {canManage && (
          <ActionForm
            collapsible
            title="Novi region"
            submit="Dodaj region"
            fields={[
              { name: 'code', label: 'Kod regiona' },
              { name: 'name', label: 'Naziv regiona' },
            ]}
            onSubmit={(v) => command('/regions', 'POST', v)}
          />
        )}
      </Panel>
    </>
  );
}
