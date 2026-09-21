import { useEffect, useState, type FormEvent } from 'react';
import { Button, FieldLabel, FormError, Input } from '@tapizlabs/ui';
import type { Student } from '../../../shared/api/types.js';
import type { StudentInput } from '../api/student-api.js';

export function StudentForm({ student, busy, error, onSave, onCancel }: { student: Student | undefined; busy: boolean; error?: string; onSave: (input: StudentInput) => Promise<unknown>; onCancel: () => void }) {
  const [index, setIndex] = useState(student?.indexDisplay ?? '');
  const [firstName, setFirstName] = useState(student?.firstName ?? '');
  const [lastName, setLastName] = useState(student?.lastName ?? '');
  useEffect(() => { setIndex(student?.indexDisplay ?? ''); setFirstName(student?.firstName ?? ''); setLastName(student?.lastName ?? ''); }, [student]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!index.trim()) return;
    await onSave({ index, firstName, lastName });
  }

  return (
    <form className="editor" onSubmit={submit}>
      <div><FieldLabel htmlFor="student-index">Student index</FieldLabel><Input id="student-index" value={index} placeholder="SW-42/2024" onChange={(event) => setIndex(event.target.value)} required /></div>
      <div className="two-col">
        <div><FieldLabel htmlFor="student-first-name">First name</FieldLabel><Input id="student-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} /></div>
        <div><FieldLabel htmlFor="student-last-name">Last name</FieldLabel><Input id="student-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} /></div>
      </div>
      <FormError message={error} />
      <div className="form-actions"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" loading={busy}>{student ? 'Save changes' : 'Create student'}</Button></div>
    </form>
  );
}
