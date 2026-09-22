import { useEffect, useState, type FormEvent } from 'react';
import { Button, FieldLabel, FormError, Input, Textarea } from '@tapizlabs/ui';
import type { Subject } from '../../../shared/api/types.js';
import type { SubjectInput } from '../api/subject-api.js';

export function PredmetForm({ subject, busy, error, onSave, onCancel, formId }: { subject: Subject | undefined; busy: boolean; error?: string; onSave: (input: SubjectInput) => Promise<unknown>; onCancel: () => void; formId?: string }) {
  const [code, setŠifra] = useState(subject?.code ?? '');
  const [name, setNaziv] = useState(subject?.name ?? '');
  const [description, setOpis] = useState(subject?.description ?? '');
  useEffect(() => { setŠifra(subject?.code ?? ''); setNaziv(subject?.name ?? ''); setOpis(subject?.description ?? ''); }, [subject]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!code.trim() || !name.trim()) return;
    await onSave({ code, name, description });
  }

  return (
    <form id={formId} className="editor" onSubmit={submit}>
      <div><FieldLabel htmlFor="subject-code">Šifra</FieldLabel><Input id="subject-code" value={code} maxLength={16} onChange={(event) => setŠifra(event.target.value.toUpperCase())} required /></div>
      <div><FieldLabel htmlFor="subject-name">Naziv</FieldLabel><Input id="subject-name" value={name} onChange={(event) => setNaziv(event.target.value)} required /></div>
      <div><FieldLabel htmlFor="subject-description">Opis</FieldLabel><Textarea id="subject-description" rows={5} value={description} onChange={(event) => setOpis(event.target.value)} placeholder="Kratak akademski opis predmeta." /></div>
      <FormError message={error} />
      {!formId ? <div className="form-actions"><Button type="button" variant="secondary" onClick={onCancel}>Otkaži</Button><Button type="submit" loading={busy}>{subject ? 'Sačuvaj izmene' : 'Kreiraj predmet'}</Button></div> : null}
    </form>
  );
}
