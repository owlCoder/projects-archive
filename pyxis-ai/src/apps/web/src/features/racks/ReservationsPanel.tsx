import { useState } from 'react';
import type { PageOfReservationDto, RackDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { numberOf, toUtcIso } from '../../shared/forms/values';
import { ActionButton } from '../../shared/ui/ActionButton';
import { ActionForm } from '../../shared/ui/ActionForm';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel } from '../../shared/ui/Layout';

const pageSize = 25;
const hourMs = 3600000;

export function ReservationsPanel({
  rack,
  asOfUtc,
  canManage,
}: {
  rack: RackDto;
  asOfUtc: string;
  canManage: boolean;
}) {
  // Captured once so the default window does not shift while the form is open.
  const [formTime] = useState(Date.now);
  const [reservationPage, setReservationPage] = useState(1);
  const history = useApi<PageOfReservationDto>(
    `/racks/${rack.id}/reservations?page=${reservationPage}&pageSize=${pageSize}`,
  );
  const command = useCommand();
  return (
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
                {x.status === 'Confirmed' && Date.parse(x.fromUtc) > Date.parse(asOfUtc)
                  ? '· Future'
                  : ''}
                {x.status === 'Confirmed' && Date.parse(x.untilUtc) <= Date.parse(asOfUtc)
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
            disabled={reservationPage * pageSize >= history.data.total}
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
            value: new Date(formTime + hourMs).toISOString().slice(0, 16),
          },
        ]}
        onSubmit={(v) =>
          command(`/racks/${rack.id}/reservations`, 'POST', {
            startU: numberOf(v, 'startU'),
            heightU: numberOf(v, 'heightU'),
            fromUtc: toUtcIso(v.fromUtc ?? ''),
            untilUtc: toUtcIso(v.untilUtc ?? ''),
            requestKey: crypto.randomUUID(),
          })
        }
      />
    </Panel>
  );
}
