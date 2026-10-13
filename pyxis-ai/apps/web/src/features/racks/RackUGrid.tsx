import type { URowDto } from '../../shared/api/contracts';

const labels: Record<string, string> = {
  Free: 'Slobodno',
  Blocked: 'Blokirano',
  Occupied: 'Zauzeto',
  Reserved: 'Rezervisano',
};

export function RackUGrid({ rows }: { rows: URowDto[] }) {
  return (
    <>
      <table aria-label="Vertikalni U raspored" className="rack-u">
        <thead>
          <tr>
            <th>U</th>
            <th>Stanje</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.u} className={`u-row ${row.state.toLowerCase()}`}>
              <th scope="row">U{row.u}</th>
              <td>
                {labels[row.state] ?? row.state} · {row.label}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="u-legend">
        U1 je na dnu. Stanja su označena tekstom i bojom. Trajno instalirana oprema ostaje prikazana
        i pri izboru budućeg vremena.
      </p>
    </>
  );
}
