import { useState } from 'react';
import { useParams } from 'react-router';
import type {
  RackLayoutDto,
  PageOfReservationDto,
  AssetPlacementContract,
  SuggestionDto,
} from '../../shared/api/contracts';
import { RackUGrid } from './RackUGrid';
import { useApi, useCommand, usePermissions } from '../../shared/api/hooks';
import { toUtcIso, numberOf, optionalNumber } from '../../shared/forms/values';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Header, Crumbs, Tag, Loading } from '../../shared/ui/Layout';
import { Capacity } from '../../shared/ui/Capacity';
import { ActionForm } from '../../shared/ui/ActionForm';
import { ActionButton } from '../../shared/ui/ActionButton';

export function RackPage() {
  const [formTime] = useState(Date.now);
  const { id } = useParams();
  const [at, setAt] = useState('');
  const [reservationPage, setReservationPage] = useState(1);
  const history = useApi<PageOfReservationDto>(
    id ? `/racks/${id}/reservations?page=${reservationPage}&pageSize=25` : undefined,
  );
  const query = useApi<RackLayoutDto>(
    id ? `/racks/${id}/layout${at ? `?atUtc=${encodeURIComponent(toUtcIso(at))}` : ''}` : undefined,
  );
  const layout = query.data;
  const catalog = useApi<AssetPlacementContract[]>('/assets/placement-catalog');
  const permissions = usePermissions();
  const canManage = permissions.includes(Permissions.infrastructureManage);
  const command = useCommand();
  const [suggestions, setSuggestions] = useState<SuggestionDto[]>([]);
  const assetField = {
    name: 'assetId',
    label: 'Asset opreme',
    ...(__DEVELOPMENT_DEMO__
      ? {
          options:
            catalog.data?.map((a) => ({
              value: a.assetId,
              label: `${a.name} · ${a.heightU}U / ${a.weightKg ?? '?'}kg · ${a.lifecycleStatus}`,
            })) ?? [],
        }
      : {}),
  };
  if (query.error)
    return (
      <ErrorNotice
        error={query.error}
        retry={() => {
          void query.refetch();
        }}
      />
    );
  if (!layout) return <Loading />;
  const rack = layout.rack;
  return (
    <>
      <Crumbs items={[{ label: 'Zona', to: `/zones/${rack.zoneId}` }]} />
      <Header
        eyebrow={`${rack.code} · ${rack.heightU}U · ${rack.weightLimitKg ?? 'Bez limita'} kg`}
        title={rack.name}
      >
        <Tag>{rack.isActive ? 'Active' : 'Inactive'}</Tag>
      </Header>
      <p className="code">Rack ID: {rack.id}</p>
      <Capacity data={layout.capacity} />
      <div className="actions">
        <label>
          Prikaz u trenutku (UTC)
          <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
        </label>
        <button type="button" onClick={() => setAt('')}>
          Prikaži sada
        </button>
        <ActionButton
          disabled={!canManage}
          confirm="Promeniti status rack-a? Neaktivan rack ne prima opremu i rezervacije."
          action={() =>
            command(`/racks/${id}/${rack.isActive ? 'deactivate' : 'activate'}`, 'POST', {
              version: rack.version,
            })
          }
        >
          {rack.isActive ? 'Deaktiviraj rack' : 'Aktiviraj rack'}
        </ActionButton>
      </div>
      <div className="rack-grid">
        <div>
          <RackUGrid rows={layout.rows} />
        </div>
        <div>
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
                    <td>{catalog.data?.find((x) => x.assetId === p.assetId)?.name ?? p.assetId}</td>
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
                assetField,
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
                command(`/racks/${id}/placements`, 'POST', {
                  assetId: v.assetId,
                  startU: numberOf(v, 'startU'),
                  reservationId: v.reservationId || null,
                })
              }
            />
          </Panel>
          <Panel title="Rezervacije i budući prostor">
            <ErrorNotice error={history.error} />
            <table aria-label="Rezervacije rack-a">
              <thead>
                <tr>
                  <th>U opseg</th>
                  <th>Period · lokalno vreme</th>
                  <th>Status</th>
                  <th>Akcija</th>
                </tr>
              </thead>
              <tbody>
                {history.data?.items.map((x) => (
                  <tr key={x.id}>
                    <td>
                      U{x.startU}–U{x.startU + x.heightU - 1}
                    </td>
                    <td>
                      {new Date(x.fromUtc).toLocaleString('sr-Latn')}
                      <br />
                      {new Date(x.untilUtc).toLocaleString('sr-Latn')}
                    </td>
                    <td>
                      {x.status}{' '}
                      {x.status === 'Confirmed' &&
                      Date.parse(x.fromUtc) > Date.parse(layout.capacity.asOfUtc)
                        ? '· Future'
                        : ''}
                      {x.status === 'Confirmed' &&
                      Date.parse(x.untilUtc) <= Date.parse(layout.capacity.asOfUtc)
                        ? '· Expired'
                        : ''}
                    </td>
                    <td>
                      {x.status === 'Confirmed' && (
                        <ActionButton
                          disabled={!canManage}
                          confirm="Otkazati rezervaciju?"
                          action={() => command(`/rack-reservations/${x.id}/cancel`)}
                        >
                          Otkaži
                        </ActionButton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {history.data && (
              <div className="pagination">
                <button
                  disabled={reservationPage === 1}
                  onClick={() => setReservationPage((page) => page - 1)}
                >
                  Prethodna stranica rezervacija
                </button>
                <span>
                  Stranica {reservationPage} · {history.data.total} rezervacija
                </span>
                <button
                  disabled={reservationPage * 25 >= history.data.total}
                  onClick={() => setReservationPage((page) => page + 1)}
                >
                  Sledeća stranica rezervacija
                </button>
              </div>
            )}
            <ActionForm
              collapsible
              title="Nova U rezervacija"
              submit="Rezerviši U prostor"
              disabled={!canManage}
              fields={[
                {
                  name: 'startU',
                  label: 'Početni U rezervacije',
                  type: 'number',
                  min: 1,
                  max: rack.heightU,
                  step: '1',
                },
                {
                  name: 'heightU',
                  label: 'Visina rezervacije (U)',
                  type: 'number',
                  min: 1,
                  max: rack.heightU,
                  step: '1',
                },
                {
                  name: 'fromUtc',
                  label: 'Od (UTC)',
                  type: 'datetime-local',
                  value: new Date(formTime).toISOString().slice(0, 16),
                },
                {
                  name: 'untilUtc',
                  label: 'Do (UTC)',
                  type: 'datetime-local',
                  value: new Date(formTime + 3600000).toISOString().slice(0, 16),
                },
              ]}
              onSubmit={(v) =>
                command(`/racks/${id}/reservations`, 'POST', {
                  startU: numberOf(v, 'startU'),
                  heightU: numberOf(v, 'heightU'),
                  fromUtc: toUtcIso(v.fromUtc ?? ''),
                  untilUtc: toUtcIso(v.untilUtc ?? ''),
                  requestKey: crypto.randomUUID(),
                })
              }
            />
          </Panel>
          <Panel title="Predlozi rasporeda prema težini">
            <p className="empty">
              Deterministička preporuka nižeg centra mase. Predlog prolazi sve provere, ali ne
              rezerviše prostor.
            </p>
            <ActionForm
              collapsible
              title="Izračunavanje predloga"
              submit="Prikaži predloge"
              disabled={!canManage}
              fields={[assetField]}
              onSubmit={async (v) => {
                const rows = await command<SuggestionDto[]>(
                  `/racks/${id}/placement-suggestions?assetId=${v.assetId}`,
                  'GET',
                );
                setSuggestions(rows);
              }}
            />
            {suggestions.map((s) => (
              <div className="notice" key={s.startU}>
                <strong>
                  U{s.startU}–U{s.startU + s.heightU - 1}
                </strong>
                <span>Centar mase: {s.score.toFixed(2)} U</span>
                <span>{s.reason}</span>
              </div>
            ))}
          </Panel>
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
                command(`/racks/${id}`, 'PUT', {
                  code: rack.code,
                  ...v,
                  heightU: numberOf(v, 'heightU'),
                  weightLimitKg: optionalNumber(v, 'weightLimitKg'),
                  version: rack.version,
                })
              }
            />
          </Panel>
        </div>
      </div>
    </>
  );
}
