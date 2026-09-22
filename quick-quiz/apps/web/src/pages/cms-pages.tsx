import { useState, type SelectHTMLAttributes } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BaseModal, BookOpen, Button, EmptyState, ErrorState, FormError, Input, LoadingState, PageHeader, Plus, StatusBadge, Surface, UploadCloud, Users } from '@tapizlabs/ui';
import type { CsvRow, Student, Subject } from '../shared/api/types.js';
import { archiveSubject, createSubject, getSubject, listSubjects, updateSubject, type SubjectInput } from '../features/subject-management/api/subject-api.js';
import { createStudent, listStudents, updateStudent, type StudentInput } from '../features/student-management/api/student-api.js';
import { addEnrollment, confirmCsv, listRoster, previewCsv, removeEnrollment } from '../features/roster-management/api/roster-api.js';
import { SubjectForm } from '../features/subject-management/components/subject-form.js';
import { StudentForm } from '../features/student-management/components/student-form.js';

const message = (reason: unknown) => reason instanceof Error ? reason.message : 'The request could not be completed.';
const nameOf = (student: Student) => [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Unnamed student';
const statusVariant = (active: boolean) => active ? 'success' as const : 'inactive' as const;
const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={`input-field ${props.className ?? ''}`} />;

export function OverviewPage() {
  const subjects = useQuery({ queryKey: ['subjects', 'overview'], queryFn: () => listSubjects('', 'active') });
  const students = useQuery({ queryKey: ['students', 'overview'], queryFn: () => listStudents() });
  return (
    <section className="cms-page">
      <PageHeader title="Overview" subtitle="Administration" description="Keep the assessment catalogue, rosters and upcoming exam work in one calm operational view." icon={<BookOpen size={22} />} />
      <div className="overview-grid">
        <Surface padding="lg" radius="xl"><p className="eyebrow">ACTIVE SUBJECTS</p><strong className="overview-value">{subjects.data?.length ?? '—'}</strong><p className="muted">Subjects currently available for assessment authoring and scheduling.</p></Surface>
        <Surface padding="lg" radius="xl"><p className="eyebrow">STUDENT DIRECTORY</p><strong className="overview-value">{students.data?.length ?? '—'}</strong><p className="muted">Students can belong to multiple subject rosters without duplicated identities.</p></Surface>
      </div>
      <Surface className="overview-workspace" padding="lg" radius="xl" variant="muted"><div><p className="eyebrow">WORKFLOW</p><h2>Author → template → schedule</h2><p className="muted">Build versioned questions, define selection rules, then schedule a sitting with a frozen candidate pool.</p></div><span className="workflow-line">Question bank <b>→</b> Exam templates <b>→</b> Sessions</span></Surface>
    </section>
  );
}

export function SubjectsPage({ onOpen }: { onOpen: (id: string) => void }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active');
  const [editing, setEditing] = useState<Subject>();
  const [creating, setCreating] = useState(false);
  const [archiving, setArchiving] = useState<Subject>();
  const [error, setError] = useState('');
  const subjects = useQuery({ queryKey: ['subjects', search, status], queryFn: () => listSubjects(search, status) });
  const save = useMutation({ mutationFn: (input: SubjectInput) => editing ? updateSubject(editing.id, input) : createSubject(input), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['subjects'] }); setEditing(undefined); setCreating(false); }, onError: (reason) => setError(message(reason)) });
  const archive = useMutation({ mutationFn: archiveSubject, onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['subjects'] }); setArchiving(undefined); } });
  const list = subjects.data ?? [];

  return (
    <section className="cms-page">
      <PageHeader title="Subjects" subtitle="Catalogue" description="Academic subjects and the rosters that define who can be assessed." icon={<BookOpen size={22} />} actions={<Button icon={<Plus size={16} />} onClick={() => { setError(''); setCreating(true); }}>New subject</Button>} />
      <Surface padding="sm" radius="xl" className="data-toolbar"><Input aria-label="Search subjects" placeholder="Search code or name" value={search} onChange={(event) => setSearch(event.target.value)} /><Select aria-label="Subject status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="active">Active</option><option value="archived">Archived</option><option value="">All statuses</option></Select></Surface>
      {subjects.isLoading ? <LoadingState message="Loading subjects…" /> : subjects.isError ? <ErrorState error={subjects.error instanceof Error ? subjects.error : new Error('Unable to load subjects.')} /> : list.length === 0 ? <EmptyState title="No subjects found" description="Create a subject to begin organizing questions and student rosters." action={<Button icon={<Plus size={16} />} onClick={() => setCreating(true)}>New subject</Button>} /> : (
        <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Code</th><th>Name</th><th>Status</th><th>Students</th><th>Updated</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{list.map((subject) => <tr key={subject.id} className="clickable-row" onClick={() => onOpen(subject.id)}><td><strong>{subject.code}</strong></td><td><div className="primary-cell">{subject.name}<small>{subject.description || 'No description'}</small></div></td><td><StatusBadge label={subject.isActive ? 'Active' : 'Archived'} variant={statusVariant(subject.isActive)} /></td><td>{subject._count?.students ?? '—'}</td><td>{new Date(subject.updatedAt).toLocaleDateString()}</td><td className="row-actions"><Button variant="ghost" size="xs" onClick={(event) => { event.stopPropagation(); setEditing(subject); setError(''); }}>Edit</Button>{subject.isActive && <Button variant="link" size="xs" onClick={(event) => { event.stopPropagation(); setArchiving(subject); }}>Archive</Button>}</td></tr>)}</tbody></table></div></Surface>
      )}
      <BaseModal isOpen={creating || Boolean(editing)} onClose={() => { setCreating(false); setEditing(undefined); }} title={editing ? 'Edit subject' : 'New subject'} subtitle="Subject codes are normalized and remain stable in historical exam records." size="lg" xShown footer={<><Button variant="secondary" onClick={() => { setCreating(false); setEditing(undefined); }}>Cancel</Button><Button loading={save.isPending} onClick={() => (document.getElementById('subject-editor-form') as HTMLFormElement | null)?.requestSubmit()}>{editing ? 'Save changes' : 'Create subject'}</Button></>}><SubjectForm formId="subject-editor-form" subject={editing} busy={save.isPending} error={error} onSave={(input) => save.mutateAsync(input)} onCancel={() => { setCreating(false); setEditing(undefined); }} /></BaseModal>
      <ConfirmAction open={Boolean(archiving)} title="Archive subject?" body={`${archiving?.code ?? 'This subject'} will remain in historical records but cannot be used for new assessment work.`} busy={archive.isPending} confirm="Archive subject" onCancel={() => setArchiving(undefined)} onConfirm={() => archiving && archive.mutate(archiving.id)} />
    </section>
  );
}

export function SubjectDetailPage({ subjectId, onBack }: { subjectId: string; onBack: () => void }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'general' | 'roster'>('general');
  const [error, setError] = useState('');
  const [studentId, setStudentId] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [removing, setRemoving] = useState<Student>();
  const subject = useQuery({ queryKey: ['subject', subjectId], queryFn: () => getSubject(subjectId) });
  const roster = useQuery({ queryKey: ['roster', subjectId], queryFn: () => listRoster(subjectId), enabled: tab === 'roster' });
  const students = useQuery({ queryKey: ['students', 'all'], queryFn: () => listStudents() });
  const save = useMutation({ mutationFn: (input: SubjectInput) => updateSubject(subjectId, input), onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['subject', subjectId] }), onError: (reason) => setError(message(reason)) });
  const enroll = useMutation({ mutationFn: () => addEnrollment(subjectId, studentId), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['roster', subjectId] }); setStudentId(''); }, onError: (reason) => setError(message(reason)) });
  const remove = useMutation({ mutationFn: (id: string) => removeEnrollment(subjectId, id), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['roster', subjectId] }); setRemoving(undefined); } });
  if (subject.isLoading) return <section className="cms-page"><LoadingState message="Loading subject…" /></section>;
  if (subject.isError || !subject.data) return <section className="cms-page"><ErrorState error={new Error('This subject is unavailable.')} /></section>;
  const activeIds = new Set((roster.data ?? []).map((entry) => entry.student.id));

  return (
    <section className="cms-page">
      <Button variant="link" icon={<ArrowLeft size={16} />} onClick={onBack}>Subjects</Button>
      <PageHeader title={subject.data.name} subtitle={`Subject · ${subject.data.code}`} description={subject.data.description || 'No subject description has been added.'} icon={<BookOpen size={22} />} meta={<StatusBadge label={subject.data.isActive ? 'Active' : 'Archived'} variant={statusVariant(subject.data.isActive)} />} />
      <div className="tabs" role="tablist"><button role="tab" aria-selected={tab === 'general'} onClick={() => setTab('general')}>General</button><button role="tab" aria-selected={tab === 'roster'} onClick={() => setTab('roster')}>Roster <span>{subject.data._count?.students ?? ''}</span></button></div>
      {tab === 'general' ? <Surface padding="lg" radius="xl"><SubjectForm subject={subject.data} busy={save.isPending} error={error} onSave={(input) => save.mutateAsync(input)} onCancel={onBack} /></Surface> : <>
        <Surface padding="sm" radius="xl" className="roster-controls"><Select aria-label="Add an existing student" value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">Add existing student…</option>{(students.data ?? []).filter((student) => !activeIds.has(student.id)).map((student) => <option key={student.id} value={student.id}>{student.indexDisplay} — {nameOf(student)}</option>)}</Select><Button icon={<Plus size={16} />} disabled={!studentId} loading={enroll.isPending} onClick={() => enroll.mutate()}>Add to roster</Button><Button variant="secondary" icon={<UploadCloud size={16} />} onClick={() => setImportOpen(true)}>Import CSV</Button></Surface>
        <FormError message={error} />
        {roster.isLoading ? <LoadingState message="Loading roster…" /> : (roster.data ?? []).length === 0 ? <EmptyState title="This roster is empty" description="Add an existing student or import a CSV roster." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Index</th><th>Student</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{roster.data?.map((entry) => <tr key={entry.id}><td><strong>{entry.student.indexDisplay}</strong></td><td>{nameOf(entry.student)}</td><td className="row-actions"><Button variant="link" size="xs" onClick={() => setRemoving(entry.student)}>Remove</Button></td></tr>)}</tbody></table></div></Surface>}
        <BaseModal isOpen={importOpen} onClose={() => setImportOpen(false)} title="Import roster CSV" subtitle="Preview is read-only; the server re-parses the original CSV when you confirm." size="2xl" xShown><CsvImport subjectId={subjectId} onClose={() => setImportOpen(false)} onDone={() => { void queryClient.invalidateQueries({ queryKey: ['roster', subjectId] }); void queryClient.invalidateQueries({ queryKey: ['subject', subjectId] }); }} /></BaseModal>
        <ConfirmAction open={Boolean(removing)} title="Remove enrollment?" body={`${removing?.indexDisplay ?? 'This student'} will leave this subject roster. The student record and historical attempts remain intact.`} busy={remove.isPending} confirm="Remove from roster" onCancel={() => setRemoving(undefined)} onConfirm={() => removing && remove.mutate(removing.id)} />
      </>}
    </section>
  );
}

export function StudentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Student>();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const students = useQuery({ queryKey: ['students', search], queryFn: () => listStudents(search) });
  const save = useMutation({ mutationFn: (input: StudentInput) => editing ? updateStudent(editing.id, input) : createStudent(input), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['students'] }); setEditing(undefined); setCreating(false); }, onError: (reason) => setError(message(reason)) });
  return (
    <section className="cms-page">
      <PageHeader title="Students" subtitle="Directory" description="A single student identity can participate in multiple subject rosters." icon={<Users size={22} />} actions={<Button icon={<Plus size={16} />} onClick={() => { setCreating(true); setError(''); }}>New student</Button>} />
      <Surface padding="sm" radius="xl" className="data-toolbar"><Input aria-label="Search students" placeholder="Search name or student index" value={search} onChange={(event) => setSearch(event.target.value)} /></Surface>
      {students.isLoading ? <LoadingState message="Loading students…" /> : students.isError ? <ErrorState error={students.error instanceof Error ? students.error : new Error('Unable to load students.')} /> : (students.data ?? []).length === 0 ? <EmptyState title="No students found" description="Create a student or import a roster from a subject page." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Index</th><th>Student</th><th>Subject memberships</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{students.data?.map((student) => <tr key={student.id}><td><strong>{student.indexDisplay}</strong></td><td>{nameOf(student)}</td><td>{student.enrollments.filter((enrollment) => enrollment.isActive).map((enrollment) => enrollment.subject.code).join(', ') || <span className="muted">None</span>}</td><td className="row-actions"><Button variant="ghost" size="xs" onClick={() => { setEditing(student); setError(''); }}>Edit</Button></td></tr>)}</tbody></table></div></Surface>}
      <BaseModal isOpen={creating || Boolean(editing)} onClose={() => { setCreating(false); setEditing(undefined); }} title={editing ? 'Edit student' : 'New student'} subtitle="Student index normalization is enforced by the server." size="lg" xShown><StudentForm student={editing} busy={save.isPending} error={error} onSave={(input) => save.mutateAsync(input)} onCancel={() => { setCreating(false); setEditing(undefined); }} /></BaseModal>
    </section>
  );
}

function CsvImport({ subjectId, onClose, onDone }: { subjectId: string; onClose: () => void; onDone: () => void }) {
  const [stage, setStage] = useState<'select' | 'preview' | 'result'>('select');
  const [rows, setRows] = useState<CsvRow[]>([]);
  const [raw, setRaw] = useState('');
  const [result, setResult] = useState<{ enrolled: number; already: number; invalid: number }>();
  const [error, setError] = useState('');
  const preview = useMutation({ mutationFn: (csv: string) => previewCsv(subjectId, csv), onSuccess: (value) => { setRows(value); setStage('preview'); }, onError: (reason) => setError(message(reason)) });
  const apply = useMutation({ mutationFn: () => confirmCsv(subjectId, raw), onSuccess: (value) => { setResult(value); setStage('result'); onDone(); }, onError: (reason) => setError(message(reason)) });
  function file(fileValue?: File) { if (!fileValue) return; void fileValue.text().then((text) => { setRaw(text); setError(''); preview.mutate(text); }); }
  return <div className="csv-dialog"><ol className="import-steps"><li className={stage === 'select' ? 'active' : ''}>1 · Select</li><li className={stage === 'preview' ? 'active' : ''}>2 · Preview</li><li className={stage === 'result' ? 'active' : ''}>3 · Result</li></ol>{stage === 'select' && <label className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); file(event.dataTransfer.files[0]); }}><UploadCloud size={28} /><strong>Drop a CSV here</strong><span>or click to choose a file</span><small>Header: index,firstName,lastName</small><input type="file" accept=".csv,text/csv" onChange={(event) => file(event.target.files?.[0])} /></label>}{stage === 'preview' && <><p className="muted">Invalid and duplicate rows remain visible. Confirming sends the original CSV back to the server for authoritative re-validation.</p><Surface padding="none" radius="lg"><div className="table-wrap import-table"><table><thead><tr><th>Row</th><th>Index</th><th>Name</th><th>Status</th><th>Issue</th></tr></thead><tbody>{rows.map((row) => <tr key={row.row}><td>{row.row}</td><td><strong>{row.index || '—'}</strong></td><td>{[row.firstName, row.lastName].filter(Boolean).join(' ') || '—'}</td><td><StatusBadge label={row.status.replaceAll('_', ' ')} variant={row.status === 'READY' || row.status === 'EXISTING_STUDENT' ? 'success' : row.status === 'ALREADY_ENROLLED' ? 'info' : 'warning'} /></td><td>{row.messages.join('; ') || '—'}</td></tr>)}</tbody></table></div></Surface><div className="form-actions"><Button variant="secondary" onClick={() => setStage('select')}>Choose another file</Button><Button loading={apply.isPending} disabled={rows.every((row) => row.status !== 'READY' && row.status !== 'EXISTING_STUDENT')} onClick={() => apply.mutate()}>Confirm import</Button></div></>}{stage === 'result' && <div className="import-result"><span className="success-mark">✓</span><h3>Import complete</h3><p><strong>{result?.enrolled ?? 0}</strong> enrolled · <strong>{result?.already ?? 0}</strong> already enrolled · <strong>{result?.invalid ?? 0}</strong> skipped</p><Button onClick={onClose}>Done</Button></div>}<FormError message={error || (preview.isPending ? 'Preparing preview…' : '')} /></div>;
}

function ConfirmAction({ open, title, body, busy, confirm, onCancel, onConfirm }: { open: boolean; title: string; body: string; busy: boolean; confirm: string; onCancel: () => void; onConfirm: () => void }) {
  return <BaseModal isOpen={open} onClose={onCancel} title={title} subtitle={body} size="sm" footer={<><Button variant="secondary" onClick={onCancel}>Cancel</Button><Button variant="danger" loading={busy} onClick={onConfirm}>{confirm}</Button></>}><p className="muted">This action preserves historical assessment records.</p></BaseModal>;
}
