import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorNotice } from './ErrorNotice';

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

export const options = (...values: string[]) => values.map((value) => ({ value, label: value }));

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
