import { useEffect, useState, type FormEvent } from 'react';
import { Button, FieldLabel, FormError, Input } from '@tapizlabs/ui';
import type { Student } from '../../../shared/api/types.js';
import type { StudentInput } from '../api/student-api.js';

export function StudentForm({ student, busy, error, onSave, onCancel }: { student: Student | undefined; busy: boolean; error?: string; onSave: (input: StudentInput) => Promise<unknown>; onCancel: () => void }) {
  const [index, setIndeks] = useState(student?.indexDisplay ?? '');
  const [firstName, setFirstNaziv] = useState(student?.firstName ?? '');
  const [lastName, setLastNaziv] = useState(student?.lastName ?? '');
  useEffect(() => { setIndeks(student?.indexDisplay ?? ''); setFirstNaziv(student?.firstName ?? ''); setLastNaziv(student?.lastName ?? ''); }, [student]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!index.trim()) return;
    await onSave({ index, firstName, lastName });
  }

  return (
    <form className="editor" onSubmit={submit}>
      <div><FieldLabel htmlFor="student-index">Broj indeksa</FieldLabel><Input id="student-index" value={index} placeholder="RA 101/2023" onChange={(event) => setIndeks(event.target.value)} required /></div>
      <div className="two-col">
        <div><FieldLabel htmlFor="student-first-name">Ime</FieldLabel><Input id="student-first-name" value={firstName} onChange={(event) => setFirstNaziv(event.target.value)} /></div>
        <div><FieldLabel htmlFor="student-last-name">Prezime</FieldLabel><Input id="student-last-name" value={lastName} onChange={(event) => setLastNaziv(event.target.value)} /></div>
      </div>
      <FormError message={error} />
      <div className="form-actions"><Button type="button" variant="secondary" onClick={onCancel}>Otkaži</Button><Button type="submit" loading={busy}>{student ? 'Sačuvaj izmene' : 'Kreiraj studenta'}</Button></div>
    </form>
  );
}
