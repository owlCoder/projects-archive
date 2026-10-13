import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../api/client';
import type { CapacityDto } from '../api/contracts';
export type Field = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  value?: string;
  min?: number;
  max?: number;
  step?: string;
};
export function ErrorNotice({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null;
  const detail = error instanceof Error ? error.message : 'Zahtev nije uspeo.';
  const code = error instanceof ApiError ? error.code : 'VALIDATION';
  return (
    <div role="alert" className="notice error">
      <strong>{code}</strong>
      <span>{detail}</span>
      {error instanceof ApiError && error.status === 409 && (
        <span>
          Podaci su promenjeni ili je prostor zauzet. Osvežite prikaz pre ponovnog pokušaja.
        </span>
      )}
      {retry && (
        <button type="button" onClick={retry}>
          Osveži prikaz
        </button>
      )}
    </div>
  );
}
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
export function ActionForm({
  title,
  fields,
  submit,
  onSubmit,
  disabled = false,
  collapsible = false,
  extraFields,
}: {
  title: string;
  fields: Field[];
  submit: string;
  onSubmit: (values: Record<string, string>) => Promise<unknown>;
  disabled?: boolean;
  collapsible?: boolean;
  extraFields?: ReactNode;
}) {
  const defaults = Object.fromEntries(fields.map((f) => [f.name, f.value ?? '']));
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, string>>({ defaultValues: defaults });
  const [failure, setFailure] = useState<unknown>();
  const [saved, setSaved] = useState(false);
  const send = handleSubmit(async (values) => {
    setFailure(undefined);
    setSaved(false);
    for (const field of fields) {
      const value = values[field.name] ?? '';
      let schema = z.string();
      if (field.required !== false) schema = schema.min(1, 'Polje je obavezno.');
      const check = schema.safeParse(value.trim());
      if (!check.success) {
        setError(field.name, { message: check.error.issues[0]?.message });
        return;
      }
      if (
        field.type === 'number' &&
        value &&
        (!Number.isFinite(Number(value)) ||
          (field.min !== undefined && Number(value) < field.min) ||
          (field.max !== undefined && Number(value) > field.max) ||
          (field.step === '1' && !Number.isInteger(Number(value))))
      ) {
        setError(field.name, { message: 'Unesite broj u dozvoljenom opsegu.' });
        return;
      }
    }
    try {
      await onSubmit(values);
      setSaved(true);
    } catch (error) {
      setFailure(error);
    }
  });
  const content = (
    <form aria-label={title} onSubmit={send} noValidate className="action-form">
      <fieldset disabled={disabled || isSubmitting}>
        <legend>{title}</legend>
        <div className="form-grid">
          {fields.map((field) => (
            <label key={field.name}>
              {field.label}
              {field.options ? (
                <select
                  aria-label={field.label}
                  aria-invalid={!!errors[field.name]}
                  {...register(field.name)}
                >
                  <option value="">Izaberite…</option>
                  {field.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : field.type === 'textarea' ? (
                <textarea
                  aria-label={field.label}
                  aria-invalid={!!errors[field.name]}
                  {...register(field.name)}
                  rows={3}
                />
              ) : (
                <input
                  aria-label={field.label}
                  aria-invalid={!!errors[field.name]}
                  {...register(field.name)}
                  type={field.type ?? 'text'}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                />
              )}
              {errors[field.name] && (
                <span role="alert" className="field-error">
                  {errors[field.name]?.message}
                </span>
              )}
            </label>
          ))}
        </div>
        {extraFields}
        <button className="primary" type="submit">
          {isSubmitting ? 'Čuvanje…' : submit}
        </button>
      </fieldset>
      <ErrorNotice error={failure} />
      {saved && (
        <p role="status" className="success">
          Promena je sačuvana.
        </p>
      )}
    </form>
  );
  return collapsible ? (
    <details className="form-disclosure">
      <summary role="button">{title}</summary>
      {content}
    </details>
  ) : (
    content
  );
}
export function ActionButton({
  children,
  action,
  confirm,
  disabled,
}: {
  children: ReactNode;
  action: () => Promise<unknown>;
  confirm?: string;
  disabled?: boolean;
}) {
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  return (
    <span className="action-button">
      <button
        type="button"
        disabled={disabled || busy}
        onClick={async () => {
          if (confirm && !window.confirm(confirm)) return;
          setError(undefined);
          setBusy(true);
          try {
            await action();
          } catch (e) {
            setError(e);
          } finally {
            setBusy(false);
          }
        }}
      >
        {children}
      </button>
      <ErrorNotice error={error} />
    </span>
  );
}
export const options = (...values: string[]) => values.map((value) => ({ value, label: value }));
