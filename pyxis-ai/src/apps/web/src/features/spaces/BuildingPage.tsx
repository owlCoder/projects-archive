import { useState } from 'react';
import { useParams } from 'react-router';
import type { BuildingDto, FacilityDto, RoomDto, ExpansionDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { usePermissions } from '../../shared/auth/usePermissions';
import { toUtcIso, numberOf } from '../../shared/forms/values';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Header, Crumbs, Tag, Loading } from '../../shared/ui/Layout';
import { EntityList } from '../../shared/ui/EntityList';
import { ActionForm } from '../../shared/ui/ActionForm';
import { options } from '../../shared/forms/fields';
import { ActionButton } from '../../shared/ui/ActionButton';

export function BuildingPage() {
  const [formTime] = useState(Date.now);
  const { id } = useParams();
  const building = useApi<BuildingDto>(id ? `/buildings/${id}` : undefined);
  const facility = useApi<FacilityDto>(
    building.data ? `/facilities/${building.data.facilityId}` : undefined,
  );
  const rooms = useApi<RoomDto[]>(building.data ? `/buildings/${id}/rooms` : undefined);
  const plans = useApi<ExpansionDto[]>(
    building.data ? `/buildings/${id}/expansion-plans` : undefined,
  );
  const command = useCommand();
  const canManage = usePermissions().includes(Permissions.infrastructureManage);
  if (building.error) return <ErrorNotice error={building.error} />;
  if (!building.data) return <Loading />;
  return (
    <>
      <Crumbs
        items={
          facility.data ? [{ label: facility.data.code, to: `/sites/${facility.data.siteId}` }] : []
        }
      />
      <Header eyebrow={`${building.data.code} · Objekat`} title={building.data.name} />
      <div className="columns">
        <Panel title="Prostorije">
          <ErrorNotice error={rooms.error} />
          <EntityList rows={rooms.data ?? []} path="/rooms" />
          <ActionForm
            collapsible
            title="Nova prostorija"
            submit="Dodaj prostoriju"
            disabled={!canManage}
            fields={[
              { name: 'code', label: 'Kod prostorije' },
              { name: 'name', label: 'Naziv prostorije' },
            ]}
            onSubmit={(v) => command(`/buildings/${id}/rooms`, 'POST', { ...v, version: 1 })}
          />
        </Panel>
        <Panel title="Planirana proširenja">
          <ErrorNotice error={plans.error} />
          <p className="empty">
            Nacrt ne menja stvarni prostor i kapacitet. Primena odobrenog plana stvara jednu
            prostoriju i zonu.
          </p>
          {plans.data?.map((p) => (
            <article className="panel" key={p.id}>
              <strong>
                {p.roomCode} · {p.roomName}
              </strong>{' '}
              <Tag>{p.status}</Tag>
              <p>
                {p.areaM2} m² · {new Date(p.targetUtc).toLocaleString('sr-Latn')}
              </p>
              <div className="actions">
                {p.status === 'Draft' && (
                  <ActionButton
                    disabled={!canManage}
                    action={() => command(`/expansion-plans/${p.id}/approve`)}
                  >
                    Odobri plan
                  </ActionButton>
                )}
                {p.status === 'Approved' && (
                  <ActionButton
                    disabled={!canManage}
                    confirm="Primeniti plan i kreirati novu prostoriju i zonu?"
                    action={() => command(`/expansion-plans/${p.id}/apply`)}
                  >
                    Primeni plan
                  </ActionButton>
                )}
              </div>
            </article>
          ))}
          <ActionForm
            collapsible
            title="Nacrt proširenja"
            submit="Sačuvaj nacrt"
            disabled={!canManage}
            fields={[
              { name: 'roomCode', label: 'Kod buduće prostorije' },
              { name: 'roomName', label: 'Naziv buduće prostorije' },
              { name: 'zoneCode', label: 'Kod buduće zone' },
              { name: 'zoneName', label: 'Naziv buduće zone' },
              {
                name: 'purpose',
                label: 'Namena buduće zone',
                options: options('IT', 'Network', 'Storage', 'Utilities', 'Mixed'),
              },
              {
                name: 'areaM2',
                label: 'Planirana površina (m²)',
                type: 'number',
                min: 0.01,
                max: 100000,
                step: '0.01',
              },
              {
                name: 'targetUtc',
                label: 'Planirani datum (UTC)',
                type: 'datetime-local',
                value: new Date(formTime + 7 * 86400000).toISOString().slice(0, 16),
              },
            ]}
            onSubmit={(v) =>
              command(`/buildings/${id}/expansion-plans`, 'POST', {
                ...v,
                areaM2: numberOf(v, 'areaM2'),
                targetUtc: toUtcIso(v.targetUtc ?? ''),
              })
            }
          />
        </Panel>
      </div>
    </>
  );
}
