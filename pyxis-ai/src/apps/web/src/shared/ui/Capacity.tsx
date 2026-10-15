import type { CapacityDto } from '../api/contracts';
import { Loading } from './Layout';

export function Capacity({ data }: { data?: CapacityDto }) {
  if (!data) return <Loading />;
  if (data.dataCompleteness !== 'Complete')
    return (
      <div className="notice">
        Kapacitet nije dostupan. Podaci iz rack modula nisu povezani; ne prikazujemo nepoznate
        vrednosti kao nulu.
      </div>
    );
  return (
    <div className="stats">
      {[
        ['Ukupno U', data.totalRackU],
        ['Zauzeto U', data.occupiedU],
        ['Rezervisano U', data.reservedU],
        ['Raspoloživo U', data.availableU],
        ['Blokirano U', data.blockedU],
      ].map(([label, value]) => (
        <div key={String(label)}>
          <span>{label}</span>
          <strong>{value ?? '—'}</strong>
        </div>
      ))}
    </div>
  );
}
