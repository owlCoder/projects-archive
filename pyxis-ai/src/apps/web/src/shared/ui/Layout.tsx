import { type ReactNode } from 'react';
import { Link } from 'react-router';

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function Header({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}

export function Crumbs({ items }: { items: Array<{ label: string; to: string }> }) {
  return (
    <nav aria-label="Putanja" className="crumbs">
      <Link to="/sites">Lokacije</Link>
      {items.map((x) => (
        <span key={x.to}>
          {' '}
          / <Link to={x.to}>{x.label}</Link>
        </span>
      ))}
    </nav>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="tag" data-status={typeof children === 'string' ? children : undefined}>
      {children}
    </span>
  );
}

export function Loading() {
  return (
    <div role="status" className="loading">
      Učitavanje podataka…
    </div>
  );
}
