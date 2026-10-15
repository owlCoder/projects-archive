import { useParams } from 'react-router';
import type { RoomDto, ZoneDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { usePermissions } from '../../shared/auth/usePermissions';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Header, Crumbs, Tag, Loading } from '../../shared/ui/Layout';
import { EntityList } from '../../shared/ui/EntityList';
import { ActionForm } from '../../shared/ui/ActionForm';
import { options } from '../../shared/forms/fields';
import { ActionButton } from '../../shared/ui/ActionButton';

export function RoomPage() {
  const { id } = useParams();
  const query = useApi<RoomDto>(id ? `/rooms/${id}` : undefined);
  const room = query.data;
  const zones = useApi<ZoneDto[]>(room ? `/rooms/${id}/zones` : undefined);
  const command = useCommand();
  const canManage = usePermissions().includes(Permissions.infrastructureManage);
  if (query.error) return <ErrorNotice error={query.error} />;
  if (!room) return <Loading />;
  return (
    <>
      <Crumbs items={[{ label: 'Objekat', to: `/buildings/${room.buildingId}` }]} />
      <Header eyebrow={`${room.code} · Prostorija`} title={room.name}>
        <Tag>{room.isActive ? 'Active' : 'Inactive'}</Tag>
      </Header>
      <div className="actions">
        <ActionButton
          disabled={!canManage}
          confirm="Promeniti status prostorije? Neaktivna prostorija ne prima nove rack-ove i opremu."
          action={() =>
            command(`/rooms/${id}/${room.isActive ? 'deactivate' : 'activate'}`, 'POST', {
              version: room.version,
            })
          }
        >
          {room.isActive ? 'Deaktiviraj prostoriju' : 'Aktiviraj prostoriju'}
        </ActionButton>
      </div>
      <div className="columns">
        <Panel title="Operativne zone">
          <ErrorNotice error={zones.error} />
          <EntityList rows={zones.data ?? []} path="/zones" />
          <ActionForm
            collapsible
            title="Nova operativna zona"
            submit="Dodaj zonu"
            disabled={!canManage}
            fields={[
              { name: 'code', label: 'Kod zone' },
              { name: 'name', label: 'Naziv zone' },
              {
                name: 'purpose',
                label: 'Namena zone',
                options: options('IT', 'Network', 'Storage', 'Utilities', 'Mixed'),
              },
            ]}
            onSubmit={(v) => command(`/rooms/${id}/zones`, 'POST', v)}
          />
        </Panel>
        <Panel title="Podaci prostorije">
          <ActionForm
            collapsible
            key={room.version}
            title="Izmena prostorije"
            submit="Sačuvaj prostoriju"
            disabled={!canManage}
            fields={[
              { name: 'code', label: 'Kod prostorije', value: room.code },
              { name: 'name', label: 'Naziv prostorije', value: room.name },
            ]}
            onSubmit={(v) => command(`/rooms/${id}`, 'PUT', { ...v, version: room.version })}
          />
        </Panel>
      </div>
    </>
  );
}
