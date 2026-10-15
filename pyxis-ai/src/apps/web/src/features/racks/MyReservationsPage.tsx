import { useContext, useState } from 'react';
import type { PageOfReservationDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { ActorContext } from '../../shared/auth/ActorContext';
import { usePermissions } from '../../shared/auth/usePermissions';
import { toUtcIso, numberOf } from '../../shared/forms/values';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Header } from '../../shared/ui/Layout';
import { ActionForm } from '../../shared/ui/ActionForm';
import { ActionButton } from '../../shared/ui/ActionButton';

export function MyReservationsPage() {
  const [page, setPage] = useState(1);
  const [formTime] = useState(Date.now);
  const permissions = usePermissions();
  const allowed = permissions.includes(Permissions.reservationsOwn);
  const reservations = useApi<PageOfReservationDto>(
    allowed ? `/my/rack-reservations?page=${page}&pageSize=25` : undefined,
  );
  const command = useCommand();
  const actor = useContext(ActorContext);
  if (!allowed)
    return (
      <div className="notice">
        Ova strana je namenjena korisniku sa verifikovanim tenant kontekstom i pravom
        reservations:own.
      </div>
    );
  return (
    <>
      <Header eyebrow="Privatni tenant prostor" title="Moje rack rezervacije" />
      <p className="empty">
        Prikazane su samo rezervacije vašeg tenant-a. Ova strana ne otvara administrativni inventar.
      </p>
      <ErrorNotice error={reservations.error} />
      <Panel title="Rezervacije vašeg tenant-a">
        <table>
          <thead>
            <tr>
              <th>Rack</th>
              <th>Opseg</th>
              <th>Period</th>
              <th>Status</th>
              <th>Akcija</th>
            </tr>
          </thead>
          <tbody>
            {reservations.data?.items.map((x) => (
              <tr key={x.id}>
                <td className="code">{x.rackId}</td>
                <td>
                  U{x.startU}–U{x.startU + x.heightU - 1}
                </td>
                <td>
                  {new Date(x.fromUtc).toLocaleString('sr-Latn')} →{' '}
                  {new Date(x.untilUtc).toLocaleString('sr-Latn')}
                </td>
                <td>{x.status}</td>
                <td>
                  {x.status === 'Confirmed' && (
                    <ActionButton action={() => command(`/my/rack-reservations/${x.id}/cancel`)}>
                      Otkaži svoju rezervaciju
                    </ActionButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {reservations.data && (
          <div className="actions" aria-label="Stranice rezervacija">
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              Prethodna stranica
            </button>
            <span>
              Stranica {page} · {reservations.data.total} rezervacija
            </span>
            <button
              disabled={page * 25 >= reservations.data.total}
              onClick={() => setPage((p) => p + 1)}
            >
              Sledeća stranica
            </button>
          </div>
        )}
        {reservations.data?.items
          .filter((x) => x.status === 'Confirmed')
          .map((x) => (
            <ActionForm
              collapsible
              key={x.id}
              title={`Instalacija rezervacije U${x.startU}–U${x.startU + x.heightU - 1}`}
              submit="Instaliraj sopstvenu opremu"
              fields={[{ name: 'assetId', label: 'ID sopstvenog asset-a' }]}
              onSubmit={(v) => command(`/my/rack-reservations/${x.id}/fulfil`, 'POST', v)}
            />
          ))}
      </Panel>
      <Panel title="Nova sopstvena rezervacija">
        <ActionForm
          collapsible
          title="Tenant U rezervacija"
          submit="Rezerviši sopstveni prostor"
          fields={[
            {
              name: 'rackId',
              label: 'ID odobrenog rack-a',
              value: __DEVELOPMENT_DEMO__ ? '60000000-0000-0000-0000-000000000001' : '',
            },
            { name: 'startU', label: 'Početni U', type: 'number', min: 1, max: 60, step: '1' },
            { name: 'heightU', label: 'Visina (U)', type: 'number', min: 1, max: 60, step: '1' },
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
            command('/my/rack-reservations', 'POST', {
              rackId: v.rackId,
              startU: numberOf(v, 'startU'),
              heightU: numberOf(v, 'heightU'),
              fromUtc: toUtcIso(v.fromUtc ?? ''),
              untilUtc: toUtcIso(v.untilUtc ?? ''),
              requestKey: crypto.randomUUID(),
            })
          }
        />
        {__DEVELOPMENT_DEMO__ && (
          <p className="empty">
            Demo profil: {actor}. Odobreni rack-ovi: RACK-1 / 60000000-0000-0000-0000-000000000001 i
            RACK-2 / 60000000-0000-0000-0000-000000000002.
          </p>
        )}
      </Panel>
    </>
  );
}
