import { Link } from 'react-router';

export function EntityList({
  rows,
  path,
  empty = 'Nema evidentiranih resursa.',
}: {
  rows: Array<{ id: string; code: string; name: string }>;
  path: string;
  empty?: string;
}) {
  if (!rows.length) return <p className="empty">{empty}</p>;
  return (
    <ul className="entity-list">
      {rows.map((row) => (
        <li key={row.id}>
          <Link to={`${path}/${row.id}`}>
            <span className="code">{row.code}</span>
            <strong>{row.name}</strong>
            <span aria-hidden="true">↗</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
