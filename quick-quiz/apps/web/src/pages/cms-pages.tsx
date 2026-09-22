import { useState, type SelectHTMLAttributes } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BaseModal, BookOpen, Button, EmptyState, ErrorState, FormError, Input, LoadingState, PageHeader, Plus, StatusBadge, Surface, UploadCloud } from '@tapizlabs/ui';
import type { CsvRow, Student, Subject } from '../shared/api/types.js';
import { archiveSubject, createSubject, getSubject, listSubjects, updateSubject, type SubjectInput } from '../features/subject-management/api/subject-api.js';
import { SubjectPortfolioTree } from '../features/subject-management/components/subject-portfolio-tree.js';
import { listStudents } from '../features/student-management/api/student-api.js';
import { addEnrollment, confirmCsv, listRoster, previewCsv, removeEnrollment } from '../features/roster-management/api/roster-api.js';
import { PredmetForm } from '../features/subject-management/components/subject-form.js';

const message = (reason: unknown) => reason instanceof Error ? reason.message : 'Zahtev nije moguće završiti.';
const nameOf = (student: Student) => [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Student bez imena';
const statusVariant = (active: boolean) => active ? 'success' as const : 'inactive' as const;
const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={`input-field ${props.className ?? ''}`} />;
const csvStatusLabel = (status: CsvRow['status']) => ({
  READY: 'Spremno',
  INVALID: 'Neispravno',
  DUPLICATE_IN_FILE: 'Duplikat u datoteci',
  EXISTING_STUDENT: 'Postojeći student',
  ALREADY_ENROLLED: 'Već na spisku',
}[status]);

export function PredmetsPage({ onOpen }: { onOpen: (id: string) => void }) {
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
      <PageHeader title="Predmeti" subtitle="Katalog" description="Predmeti povezuju banku pitanja, šablone, testove i studentsku istoriju. Za otvorene testove studenti se evidentiraju automatski." icon={<BookOpen size={22} />} actions={<Button icon={<Plus size={16} />} onClick={() => { setError(''); setCreating(true); }}>Novi predmet</Button>} />
      <Surface padding="sm" radius="xl" className="data-toolbar"><Input aria-label="Pretraga predmeta" placeholder="Pretražite šifru ili naziv" value={search} onChange={(event) => setSearch(event.target.value)} /><Select aria-label="Status predmeta" value={status} onChange={(event) => setStatus(event.target.value)}><option value="active">Aktivno</option><option value="archived">Arhivirano</option><option value="">Svi statusi</option></Select></Surface>
      {subjects.isLoading ? <LoadingState message="Učitavanje predmeta…" /> : subjects.isError ? <ErrorState error={subjects.error instanceof Error ? subjects.error : new Error('Učitavanje predmeta nije uspelo.')} /> : list.length === 0 ? <EmptyState title="Nema pronađenih predmeta" description="Kreirajte predmet da biste organizovali pitanja, šablone i testove." action={<Button icon={<Plus size={16} />} onClick={() => setCreating(true)}>Novi predmet</Button>} /> : (
        <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Šifra</th><th>Naziv</th><th>Status</th><th>Evidentirano studenata</th><th>Izmenjeno</th><th><span className="sr-only">Radnje</span></th></tr></thead><tbody>{list.map((subject) => <tr key={subject.id} className="clickable-row" onClick={() => onOpen(subject.id)}><td><strong>{subject.code}</strong></td><td><div className="primary-cell">{subject.name}<small>{subject.description || 'Bez opisa'}</small></div></td><td><StatusBadge label={subject.isActive ? 'Aktivno' : 'Arhivirano'} variant={statusVariant(subject.isActive)} /></td><td>{subject._count?.students ?? '—'}</td><td>{new Date(subject.updatedAt).toLocaleDateString('sr-RS')}</td><td className="row-actions"><Button variant="ghost" size="xs" onClick={(event) => { event.stopPropagation(); setEditing(subject); setError(''); }}>Izmeni</Button>{subject.isActive && <Button variant="link" size="xs" onClick={(event) => { event.stopPropagation(); setArchiving(subject); }}>Arhiviraj</Button>}</td></tr>)}</tbody></table></div></Surface>
      )}
      <BaseModal isOpen={creating || Boolean(editing)} onClose={() => { setCreating(false); setEditing(undefined); }} title={editing ? 'Izmeni predmet' : 'Novi predmet'} subtitle="Šifre predmeta se normalizuju i ostaju stabilne u istorijskim zapisima testova." size="lg" xShown footer={<><Button variant="secondary" onClick={() => { setCreating(false); setEditing(undefined); }}>Otkaži</Button><Button loading={save.isPending} onClick={() => (document.getElementById('subject-editor-form') as HTMLFormElement | null)?.requestSubmit()}>{editing ? 'Sačuvaj izmene' : 'Kreiraj predmet'}</Button></>}><PredmetForm formId="subject-editor-form" subject={editing} busy={save.isPending} error={error} onSave={(input) => save.mutateAsync(input)} onCancel={() => { setCreating(false); setEditing(undefined); }} /></BaseModal>
      <ConfirmAction open={Boolean(archiving)} title="Arhivirati predmet?" body={`${archiving?.code ?? 'Ovaj predmet'} ostaje u istorijskim zapisima, ali se ne može koristiti za nove testove.`} busy={archive.isPending} confirm="Arhiviraj predmet" onCancel={() => setArchiving(undefined)} onConfirm={() => archiving && archive.mutate(archiving.id)} />
    </section>
  );
}

export function PredmetDetailPage({ subjectId, onBack }: { subjectId: string; onBack: () => void }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'general' | 'structure' | 'roster'>('structure');
  const [error, setError] = useState('');
  const [studentId, setStudentId] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [removing, setRemoving] = useState<Student>();
  const subject = useQuery({ queryKey: ['subject', subjectId], queryFn: () => getSubject(subjectId) });
  const roster = useQuery({ queryKey: ['roster', subjectId], queryFn: () => listRoster(subjectId), enabled: tab === 'roster' });
  const students = useQuery({ queryKey: ['students', 'all'], queryFn: () => listStudents(), enabled: tab === 'roster' });
  const save = useMutation({ mutationFn: (input: SubjectInput) => updateSubject(subjectId, input), onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['subject', subjectId] }), onError: (reason) => setError(message(reason)) });
  const enroll = useMutation({ mutationFn: () => addEnrollment(subjectId, studentId), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['roster', subjectId] }); setStudentId(''); }, onError: (reason) => setError(message(reason)) });
  const remove = useMutation({ mutationFn: (id: string) => removeEnrollment(subjectId, id), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['roster', subjectId] }); setRemoving(undefined); } });
  if (subject.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje predmeta…" /></section>;
  if (subject.isError || !subject.data) return <section className="cms-page"><ErrorState error={new Error('Traženi predmet nije dostupan.')} /></section>;
  const activeIds = new Set((roster.data ?? []).map((entry) => entry.student.id));

  return (
    <section className="cms-page">
      <Button variant="link" icon={<ArrowLeft size={16} />} onClick={onBack}>Predmeti</Button>
      <PageHeader title={subject.data.name} subtitle={`Predmet · ${subject.data.code}`} description={subject.data.description || 'Opis predmeta nije dodat.'} icon={<BookOpen size={22} />} meta={<StatusBadge label={subject.data.isActive ? 'Aktivno' : 'Arhivirano'} variant={statusVariant(subject.data.isActive)} />} />
      <div className="tabs" role="tablist"><button role="tab" aria-selected={tab === 'structure'} onClick={() => setTab('structure')}>Struktura</button><button role="tab" aria-selected={tab === 'general'} onClick={() => setTab('general')}>Podešavanja</button><button role="tab" aria-selected={tab === 'roster'} onClick={() => setTab('roster')}>Opcioni spisak <span>{subject.data._count?.students ?? ''}</span></button></div>
      {tab === 'structure' ? <SubjectPortfolioTree subjectId={subjectId} /> : tab === 'general' ? <Surface padding="lg" radius="xl"><PredmetForm subject={subject.data} busy={save.isPending} error={error} onSave={(input) => save.mutateAsync(input)} onCancel={onBack} /></Surface> : <>
        <Surface padding="md" radius="xl" variant="muted" className="subject-open-access-note"><div><strong>Spisak nije potreban za uobičajen otvoren test</strong><p>Studenti se sami evidentiraju unosom broja indeksa, imena i prezimena. Ovaj spisak koristite samo kada želite test ograničen na unapred izabrane studente.</p></div></Surface>
        <Surface padding="sm" radius="xl" className="roster-controls"><Select aria-label="Dodaj postojećeg studenta" value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">Dodaj postojećeg studenta…</option>{(students.data ?? []).filter((student) => !activeIds.has(student.id)).map((student) => <option key={student.id} value={student.id}>{student.indexDisplay} — {nameOf(student)}</option>)}</Select><Button icon={<Plus size={16} />} disabled={!studentId} loading={enroll.isPending} onClick={() => enroll.mutate()}>Dodaj na spisak</Button><Button variant="secondary" icon={<UploadCloud size={16} />} onClick={() => setImportOpen(true)}>Uvezi CSV</Button></Surface>
        <FormError message={error} />
        {roster.isLoading ? <LoadingState message="Učitavanje opcionog spiska…" /> : (roster.data ?? []).length === 0 ? <EmptyState title="Opcioni spisak je prazan" description="To je očekivano za otvorene testove. Za ograničen pristup dodajte postojeće studente ili uvezite CSV." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Broj indeksa</th><th>Student</th><th><span className="sr-only">Radnje</span></th></tr></thead><tbody>{roster.data?.map((entry) => <tr key={entry.id}><td><strong>{entry.student.indexDisplay}</strong></td><td>{nameOf(entry.student)}</td><td className="row-actions"><Button variant="link" size="xs" onClick={() => setRemoving(entry.student)}>Ukloni</Button></td></tr>)}</tbody></table></div></Surface>}
        <BaseModal isOpen={importOpen} onClose={() => setImportOpen(false)} title="Uvezi CSV spisak" subtitle="Ovo je opcioni način pripreme ograničenog testa. Pregled ne menja podatke; server ponovo obrađuje originalni CSV nakon potvrde." size="2xl" xShown><CsvImport subjectId={subjectId} onClose={() => setImportOpen(false)} onDone={() => { void queryClient.invalidateQueries({ queryKey: ['roster', subjectId] }); void queryClient.invalidateQueries({ queryKey: ['subject', subjectId] }); }} /></BaseModal>
        <ConfirmAction open={Boolean(removing)} title="Ukloniti upis?" body={`${removing?.indexDisplay ?? 'Ovaj student'} biće uklonjen sa opcionog spiska predmeta. Zapis o studentu i istorijski pokušaji ostaju sačuvani.`} busy={remove.isPending} confirm="Ukloni sa spiska" onCancel={() => setRemoving(undefined)} onConfirm={() => removing && remove.mutate(removing.id)} />
      </>}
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
  return <div className="csv-dialog"><ol className="import-steps"><li className={stage === 'select' ? 'active' : ''}>1 · Izbor</li><li className={stage === 'preview' ? 'active' : ''}>2 · Pregled</li><li className={stage === 'result' ? 'active' : ''}>3 · Rezultat</li></ol>{stage === 'select' && <label className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); file(event.dataTransfer.files[0]); }}><UploadCloud size={28} /><strong>Prevucite CSV ovde</strong><span>ili kliknite da izaberete datoteku</span><small>Zaglavlje: index,firstName,lastName</small><input type="file" accept=".csv,text/csv" onChange={(event) => file(event.target.files?.[0])} /></label>}{stage === 'preview' && <><p className="muted">Neispravni redovi i duplikati ostaju vidljivi. Potvrdom se originalni CSV ponovo šalje serveru radi konačne provere trenutnog stanja.</p><Surface padding="none" radius="lg"><div className="table-wrap import-table"><table><thead><tr><th>Red</th><th>Broj indeksa</th><th>Student</th><th>Status</th><th>Problem</th></tr></thead><tbody>{rows.map((row) => <tr key={row.row}><td>{row.row}</td><td><strong>{row.index || '—'}</strong></td><td>{[row.firstName, row.lastName].filter(Boolean).join(' ') || '—'}</td><td><StatusBadge label={csvStatusLabel(row.status)} variant={row.status === 'READY' || row.status === 'EXISTING_STUDENT' ? 'success' : row.status === 'ALREADY_ENROLLED' ? 'info' : 'warning'} /></td><td>{row.messages.join('; ') || '—'}</td></tr>)}</tbody></table></div></Surface><div className="form-actions"><Button variant="secondary" onClick={() => setStage('select')}>Izaberi drugu datoteku</Button><Button loading={apply.isPending} disabled={rows.every((row) => row.status !== 'READY' && row.status !== 'EXISTING_STUDENT')} onClick={() => apply.mutate()}>Potvrdi uvoz</Button></div></>}{stage === 'result' && <div className="import-result"><span className="success-mark">✓</span><h3>Uvoz je završen</h3><p><strong>{result?.enrolled ?? 0}</strong> upisano · <strong>{result?.already ?? 0}</strong> već na spisku · <strong>{result?.invalid ?? 0}</strong> preskočeno</p><Button onClick={onClose}>Završeno</Button></div>}<FormError message={error || (preview.isPending ? 'Priprema pregleda…' : '')} /></div>;
}

function ConfirmAction({ open, title, body, busy, confirm, onCancel, onConfirm }: { open: boolean; title: string; body: string; busy: boolean; confirm: string; onCancel: () => void; onConfirm: () => void }) {
  return <BaseModal isOpen={open} onClose={onCancel} title={title} subtitle={body} size="sm" footer={<><Button variant="secondary" onClick={onCancel}>Otkaži</Button><Button variant="danger" loading={busy} onClick={onConfirm}>{confirm}</Button></>}><p className="muted">Istorijski podaci o testovima i pokušajima ostaju sačuvani.</p></BaseModal>;
}
