import { useEffect, useState, type FormEvent } from 'react';
import { Button, FieldLabel, FormError, Input, Textarea } from '@tapizlabs/ui';
import type { Subject } from '../../../shared/api/types.js';
import type { SubjectInput } from '../api/subject-api.js';

export function SubjectForm({ subject, busy, error, onSave, onCancel, formId }: { subject: Subject | undefined; busy: boolean; error?: string; onSave: (input: SubjectInput) => Promise<unknown>; onCancel: () => void; formId?: string }) {
  const [code, setCode] = useState(subject?.code ?? '');
  const [name, setName] = useState(subject?.name ?? '');
  const [description, setDescription] = useState(subject?.description ?? '');
  useEffect(() => { setCode(subject?.code ?? ''); setName(subject?.name ?? ''); setDescription(subject?.description ?? ''); }, [subject]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!code.trim() || !name.trim()) return;
    await onSave({ code, name, description });
  }

  return (
    <form id={formId} className="editor" onSubmit={submit}>
      <div><FieldLabel htmlFor="subject-code">Code</FieldLabel><Input id="subject-code" value={code} maxLength={16} onChange={(event) => setCode(event.target.value.toUpperCase())} required /></div>
      <div><FieldLabel htmlFor="subject-name">Name</FieldLabel><Input id="subject-name" value={name} onChange={(event) => setName(event.target.value)} required /></div>
      <div><FieldLabel htmlFor="subject-description">Description</FieldLabel><Textarea id="subject-description" rows={5} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Short academic context for assistants." /></div>
      <FormError message={error} />
      {!formId ? <div className="form-actions"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" loading={busy}>{subject ? 'Save changes' : 'Create subject'}</Button></div> : null}
    </form>
  );
}
