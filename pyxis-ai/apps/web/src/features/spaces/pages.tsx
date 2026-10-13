import { useState } from 'react';
import { useParams } from 'react-router';
import {
  useApi,
  useCommand,
  usePermissions,
  optionalNumber,
  n,
  utc,
} from '../../shared/api/client';
import type {
  BuildingDto,
  FacilityDto,
  RoomDto,
  ZoneDto,
  ZoneInventoryDto,
  ExpansionDto,
  RackDto,
} from '../../shared/api/contracts';
import {
  ActionButton,
  ActionForm,
  Crumbs,
  EntityList,
  ErrorNotice,
  Header,
  Loading,
  Panel,
  Tag,
  options,
} from '../../shared/ui/components';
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
  const canManage = usePermissions().includes('infrastructure:manage');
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
                areaM2: n(v, 'areaM2'),
                targetUtc: utc(v.targetUtc ?? ''),
              })
            }
          />
        </Panel>
      </div>
    </>
  );
}
export function RoomPage() {
  const { id } = useParams();
  const query = useApi<RoomDto>(id ? `/rooms/${id}` : undefined);
  const room = query.data;
  const zones = useApi<ZoneDto[]>(room ? `/rooms/${id}/zones` : undefined);
  const command = useCommand();
  const canManage = usePermissions().includes('infrastructure:manage');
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
export function ZonePage() {
  const { id } = useParams();
  const [inventoryPage, setInventoryPage] = useState(1);
  const query = useApi<ZoneDto>(id ? `/zones/${id}` : undefined);
  const zone = query.data;
  const inventory = useApi<ZoneInventoryDto>(
    zone ? `/zones/${id}/inventory?page=${inventoryPage}&pageSize=25` : undefined,
  );
  const command = useCommand();
  const permissions = usePermissions();
  const canManage = permissions.includes('infrastructure:manage');
  if (query.error) return <ErrorNotice error={query.error} />;
  if (!zone) return <Loading />;
  return (
    <>
      <Crumbs items={[{ label: 'Prostorija', to: `/rooms/${zone.roomId}` }]} />
      <Header eyebrow={`${zone.code} · Operativna zona`} title={zone.name}>
        <div>
          <Tag>{zone.purpose}</Tag> <Tag>{zone.aisle} aisle</Tag> <Tag>{zone.accessClass}</Tag>{' '}
          <Tag>{zone.isActive ? 'Active' : 'Inactive'}</Tag>
        </div>
      </Header>
      <div className="actions">
        <ActionButton
          disabled={!canManage}
          confirm="Promeniti status zone? Neaktivna zona ne prima novu opremu."
          action={() =>
            command(`/zones/${id}/${zone.isActive ? 'deactivate' : 'activate'}`, 'POST', {
              version: zone.version,
            })
          }
        >
          {zone.isActive ? 'Deaktiviraj zonu' : 'Aktiviraj zonu'}
        </ActionButton>
      </div>
      <ErrorNotice error={inventory.error} />
      {inventory.data?.dataCompleteness !== 'Complete' && (
        <div className="notice">
          Inventar nije kompletno dostupan. Nepoznati podaci nisu predstavljeni kao prazan skup.
        </div>
      )}
      <div className="columns">
        <Panel title="Rack-ovi i oprema">
          <EntityList rows={inventory.data?.racks ?? []} path="/racks" />
          {inventory.data?.totalRacks != null && (
            <div className="actions" aria-label="Stranice inventara">
              <button disabled={inventoryPage === 1} onClick={() => setInventoryPage((p) => p - 1)}>
                Prethodna stranica
              </button>
              <span>
                Stranica {inventoryPage} · {inventory.data.totalRacks} rack-ova
              </span>
              <button
                disabled={inventoryPage * 25 >= inventory.data.totalRacks}
                onClick={() => setInventoryPage((p) => p + 1)}
              >
                Sledeća stranica
              </button>
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th>Asset</th>
                <th>U pozicija</th>
                <th>Masa</th>
              </tr>
            </thead>
            <tbody>
              {inventory.data?.placements.map((p) => (
                <tr key={p.id}>
                  <td>
                    {inventory.data.assets.find((a) => a.assetId === p.assetId)?.name ?? p.assetId}
                  </td>
                  <td>
                    U{p.startU}–U{p.startU + p.heightU - 1}
                  </td>
                  <td>{p.weightKg ?? 'Nepoznato'} kg</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ActionForm
            collapsible
            title="Novi rack"
            submit="Registruj rack"
            disabled={!canManage}
            fields={[
              { name: 'code', label: 'Kod rack-a' },
              { name: 'name', label: 'Naziv rack-a' },
              {
                name: 'heightU',
                label: 'Visina (U)',
                type: 'number',
                min: 1,
                max: 60,
                step: '1',
                value: '42',
              },
              {
                name: 'weightLimitKg',
                label: 'Maksimalna masa (kg)',
                type: 'number',
                min: 0.01,
                step: '0.01',
                required: false,
                value: '800',
              },
            ]}
            onSubmit={(v) =>
              command<RackDto>(`/zones/${id}/racks`, 'POST', {
                ...v,
                heightU: n(v, 'heightU'),
                weightLimitKg: optionalNumber(v, 'weightLimitKg'),
                version: 1,
              })
            }
          />
        </Panel>
        <Panel title="Namena i uslovi okruženja">
          <ActionForm
            collapsible
            key={zone.version}
            title="Uslovi zone"
            submit="Sačuvaj uslove zone"
            disabled={!canManage}
            fields={[
              { name: 'name', label: 'Naziv zone', value: zone.name },
              {
                name: 'purpose',
                label: 'Namena',
                value: zone.purpose,
                options: options('IT', 'Network', 'Storage', 'Utilities', 'Mixed'),
              },
              {
                name: 'environmentalClass',
                label: 'Klasa okruženja',
                value: zone.environmentalClass,
              },
              {
                name: 'temperatureMinC',
                label: 'Minimalna temperatura (°C)',
                type: 'number',
                step: '0.01',
                min: -40,
                max: 85,
                required: false,
                value: String(zone.temperatureMinC ?? ''),
              },
              {
                name: 'temperatureMaxC',
                label: 'Maksimalna temperatura (°C)',
                type: 'number',
                step: '0.01',
                min: -40,
                max: 85,
                required: false,
                value: String(zone.temperatureMaxC ?? ''),
              },
              {
                name: 'humidityMinPct',
                label: 'Minimalna vlažnost (%)',
                type: 'number',
                step: '0.01',
                min: 0,
                max: 100,
                required: false,
                value: String(zone.humidityMinPct ?? ''),
              },
              {
                name: 'humidityMaxPct',
                label: 'Maksimalna vlažnost (%)',
                type: 'number',
                step: '0.01',
                min: 0,
                max: 100,
                required: false,
                value: String(zone.humidityMaxPct ?? ''),
              },
            ]}
            onSubmit={(v) =>
              command(`/zones/${id}`, 'PUT', {
                ...v,
                temperatureMinC: optionalNumber(v, 'temperatureMinC'),
                temperatureMaxC: optionalNumber(v, 'temperatureMaxC'),
                humidityMinPct: optionalNumber(v, 'humidityMinPct'),
                humidityMaxPct: optionalNumber(v, 'humidityMaxPct'),
                version: zone.version,
              })
            }
          />
        </Panel>
      </div>
      <div className="columns">
        <Panel title="Hot / cold aisle">
          <ActionForm
            collapsible
            key={`aisle-${zone.version}`}
            title="Oznaka prolaza"
            submit="Sačuvaj oznaku"
            disabled={!canManage}
            fields={[
              {
                name: 'aisle',
                label: 'Hot / cold oznaka',
                value: zone.aisle,
                options: options('None', 'Hot', 'Cold'),
              },
            ]}
            onSubmit={(v) =>
              command(`/zones/${id}/aisle-labels`, 'PUT', { ...v, version: zone.version })
            }
          />
        </Panel>
        <Panel title="Kontrolisani pristup">
          <p className="empty">
            Za zaštićene zone potrebno je pravo <code>{zone.requiredPermission}</code>. Oznaka ne
            predstavlja fizičku bravu ili kontroler vrata.
          </p>
          <ActionForm
            collapsible
            key={`access-${zone.version}`}
            title="Pristupna politika"
            submit="Sačuvaj pristup"
            disabled={!permissions.includes('zone:restricted:manage')}
            fields={[
              {
                name: 'accessClass',
                label: 'Klasa pristupa',
                value: zone.accessClass,
                options: options('Open', 'Controlled', 'Critical'),
              },
              {
                name: 'allowedRoles',
                label: 'Dozvoljene uloge (opciono)',
                required: false,
                value: zone.allowedRoles,
                options: [
                  { value: 'InfrastructureAdmin', label: 'InfrastructureAdmin' },
                  { value: 'Operator', label: 'Operator' },
                  {
                    value: 'InfrastructureAdmin,Operator',
                    label: 'InfrastructureAdmin i Operator',
                  },
                ],
              },
            ]}
            onSubmit={(v) =>
              command(`/zones/${id}/access-policy`, 'PUT', { ...v, version: zone.version })
            }
          />
        </Panel>
      </div>
    </>
  );
}
