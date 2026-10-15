import { useState } from 'react';
import { useParams } from 'react-router';
import type { ZoneDto, ZoneInventoryDto, RackDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { usePermissions } from '../../shared/auth/usePermissions';
import { numberOf, optionalNumber } from '../../shared/forms/values';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Header, Crumbs, Tag, Loading } from '../../shared/ui/Layout';
import { EntityList } from '../../shared/ui/EntityList';
import { ActionForm } from '../../shared/ui/ActionForm';
import { options } from '../../shared/forms/fields';
import { ActionButton } from '../../shared/ui/ActionButton';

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
  const canManage = permissions.includes(Permissions.infrastructureManage);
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
                heightU: numberOf(v, 'heightU'),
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
            disabled={!permissions.includes(Permissions.zoneRestrictedManage)}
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
