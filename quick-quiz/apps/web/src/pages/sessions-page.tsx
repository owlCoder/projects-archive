import { useEffect, useMemo, useState, type SelectHTMLAttributes } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft, BaseModal, Button, Calendar, CheckCircle, Copy, EmptyState, ErrorState, FieldLabel, FormError, Input, Key, LoadingState, PageHeader, Plus, StatusBadge, Surface, Trash, Users } from '@tapizlabs/ui';
import { listSubjects } from '../features/subject-management/api/subject-api.js';
import { listStudents } from '../features/student-management/api/student-api.js';
import { listTemplates } from '../features/template-management/api/template-api.js';
import { archiveSession, createSession, getSession, listSessions, rotateSessionPasscode, saveSessionDraft, scheduleSession, type SessionDraft } from '../features/session-management/api/session-api.js';

const errorText = (reason: unknown) => reason instanceof Error ? reason.message : 'Zahtev nije moguće izvršiti.';
const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={`input-field ${props.className ?? ''}`} />;
const statusVariant = (status: string) => status === 'OPEN' ? 'active' as const : status === 'SCHEDULED' ? 'info' as const : status === 'DRAFT' ? 'pending' as const : status === 'CLOSED' || status === 'ARCHIVED' ? 'inactive' as const : 'default' as const;
const statusLabel = (status: string) => ({ OPEN: 'Otvoren', SCHEDULED: 'Zakazan', DRAFT: 'Radna verzija', CLOSED: 'Zatvoren', ARCHIVED: 'Arhiviran' }[status] ?? status);
const toLocalInput = (value?: string) => value ? new Date(value).toISOString().slice(0, 16) : '';
const fromLocalInput = (value: string) => value ? new Date(value).toISOString() : '';
const defaultDraft = (): SessionDraft => { const open = new Date(Date.now() + 3_600_000); const close = new Date(open.getTime() + 7_200_000); return { subjectId: '', templateVersionId: '', title: '', opensAt: open.toISOString(), closesAt: close.toISOString(), attemptDurationSeconds: 1200, maxAttemptsPerStudent: 1, passcodeEnabled: true, rosterMode: 'ALL_ACTIVE_ENROLLMENTS', selectedStudentIds: [], resultReleaseMode: 'HIDDEN', antiCheatPolicy: { visibility: true, focus: true, copyPaste: true } }; };

export function SessionsPage({ sessionId }: { sessionId?: string }) {
  const navigate = useNavigate();
  if (sessionId) return <SessionEditor sessionId={sessionId} onBack={() => void navigate({ to: '/admin/sessions' })} />;
  return <SessionList onNew={() => void navigate({ to: '/admin/sessions/new' })} onOpen={(id) => void navigate({ to: '/admin/sessions/$sessionId', params: { sessionId: id } })} />;
}

function SessionList({ onNew, onOpen }: { onNew: () => void; onOpen: (id: string) => void }) {
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: listSessions });
  return (
    <section className="cms-page">
      <PageHeader title="Testovi" subtitle="Termini i pristup studentima" description="Izaberite šablon, vreme rada i način pristupa. Kod otvorenog pristupa studenti se sami evidentiraju pri prvom ulasku." icon={<Calendar size={22} />} actions={<Button icon={<Plus size={16} />} onClick={onNew}>Zakaži test</Button>} />
      {sessions.isLoading ? <LoadingState message="Učitavanje testova…" /> : sessions.isError ? <ErrorState error={sessions.error instanceof Error ? sessions.error : new Error('Testovi nisu učitani.')} /> : !sessions.data?.length ? <EmptyState title="Nema zakazanih testova" description="Napravite termin iz objavljenog šablona testa." action={<Button icon={<Plus size={16} />} onClick={onNew}>Zakaži test</Button>} /> : (
        <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Test</th><th>Predmet</th><th>Otvara se</th><th>Trajanje</th><th>Pristup</th><th>Status</th></tr></thead><tbody>{sessions.data.map((session) => <tr key={session.id} className="clickable-row" onClick={() => onOpen(session.id)}><td><div className="primary-cell"><strong>{session.title}</strong><small>{session.templateVersion?.template?.name ?? 'Šablon'}</small></div></td><td>{session.subject?.code ?? '—'}</td><td>{new Date(session.opensAt).toLocaleString('sr-Latn-RS')}</td><td>{Math.round(session.attemptDurationSeconds / 60)} min</td><td>{session.rosterMode === 'SELECTED_STUDENTS' ? 'Samo izabrani studenti' : 'Otvoren pristup'}</td><td><StatusBadge label={statusLabel(session.status)} variant={statusVariant(session.status)} /></td></tr>)}</tbody></table></div></Surface>
      )}
    </section>
  );
}

function SessionEditor({ sessionId, onBack }: { sessionId: string; onBack: () => void }) {
  const isNew = sessionId === 'new';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useQuery({ queryKey: ['session', sessionId], queryFn: () => getSession(sessionId), enabled: !isNew });
  const subjects = useQuery({ queryKey: ['subjects', 'session'], queryFn: () => listSubjects('', 'active') });
  const templates = useQuery({ queryKey: ['templates', 'session'], queryFn: listTemplates });
  const [draft, setDraft] = useState<SessionDraft>(defaultDraft);
  const students = useQuery({ queryKey: ['students', 'session-roster', draft.subjectId], queryFn: () => listStudents('', draft.subjectId), enabled: Boolean(draft.subjectId) && draft.rosterMode === 'SELECTED_STUDENTS' });
  const [error, setError] = useState('');
  const [oneTimePasscode, setOneTimePasscode] = useState(() => {
    if (isNew) return '';
    const key = `qq:passcode:${sessionId}`;
    const value = sessionStorage.getItem(key) ?? '';
    sessionStorage.removeItem(key);
    return value;
  });
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!session.data) return;
    setDraft({
      subjectId: session.data.subjectId ?? '',
      templateVersionId: session.data.templateVersionId ?? '',
      title: session.data.title,
      opensAt: session.data.opensAt,
      closesAt: session.data.closesAt ?? session.data.opensAt,
      attemptDurationSeconds: session.data.attemptDurationSeconds,
      maxAttemptsPerStudent: session.data.maxAttemptsPerStudent ?? 1,
      passcodeEnabled: session.data.passcodeEnabled ?? false,
      rosterMode: session.data.rosterMode ?? 'ALL_ACTIVE_ENROLLMENTS',
      selectedStudentIds: session.data.selectedStudents?.filter((entry) => entry.isEligible).map((entry) => entry.studentId) ?? [],
      resultReleaseMode: session.data.resultReleaseMode ?? 'HIDDEN',
      antiCheatPolicy: { visibility: true, focus: true, copyPaste: true },
    });
    setDirty(false);
  }, [session.data]);

  const publishedTemplates = useMemo(() => (templates.data ?? []).filter((template) => template.status === 'PUBLISHED' && (!draft.subjectId || template.subjectId === draft.subjectId) && template.currentVersion?.publishedAt), [templates.data, draft.subjectId]);
  const selectedTemplate = publishedTemplates.find((template) => template.currentVersion?.id === draft.templateVersionId);
  const editable = isNew || session.data?.status === 'DRAFT';
  const mark = (patch: Partial<SessionDraft>) => { setDraft({ ...draft, ...patch }); setDirty(true); };

  const create = useMutation({ mutationFn: () => createSession(draft), onSuccess: (value) => { if (value.passcode) sessionStorage.setItem(`qq:passcode:${value.session.id}`, value.passcode); setOneTimePasscode(value.passcode ?? ''); setDirty(false); void queryClient.invalidateQueries({ queryKey: ['sessions'] }); void navigate({ to: '/admin/sessions/$sessionId', params: { sessionId: value.session.id } }); }, onError: (reason) => setError(errorText(reason)) });
  const save = useMutation({ mutationFn: () => saveSessionDraft(sessionId, draft), onSuccess: () => { setDirty(false); setError(''); void queryClient.invalidateQueries({ queryKey: ['sessions'] }); void session.refetch(); }, onError: (reason) => setError(errorText(reason)) });
  const schedule = useMutation({ mutationFn: () => scheduleSession(sessionId), onSuccess: () => { setDirty(false); setError(''); void queryClient.invalidateQueries({ queryKey: ['sessions'] }); void session.refetch(); }, onError: (reason) => setError(errorText(reason)) });
  const rotate = useMutation({ mutationFn: () => rotateSessionPasscode(sessionId), onSuccess: (value) => { setOneTimePasscode(value.passcode); void session.refetch(); }, onError: (reason) => setError(errorText(reason)) });
  const archive = useMutation({ mutationFn: () => archiveSession(sessionId), onSuccess: () => { setArchiveOpen(false); void queryClient.invalidateQueries({ queryKey: ['sessions'] }); onBack(); }, onError: (reason) => setError(errorText(reason)) });

  if (!isNew && session.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje testa…" /></section>;
  if (!isNew && (session.isError || !session.data)) return <section className="cms-page"><ErrorState error={new Error('Test nije moguće učitati.')} /></section>;

  return (
    <section className="cms-page">
      <Button variant="link" icon={<ArrowLeft size={16} />} onClick={onBack}>Testovi</Button>
      <PageHeader title={isNew ? 'Zakaži test' : session.data?.title ?? 'Test'} subtitle={isNew ? 'Nova radna verzija' : `${session.data?.subject?.code ?? 'Predmet'} · ${session.data?.templateVersion?.template?.name ?? 'Šablon'}`} description={isNew ? 'Izaberite objavljeni šablon, način pristupa i vremenski prozor.' : `Test koristi verziju šablona ${session.data?.templateVersion?.versionNumber ?? '—'} i ${session.data?.candidateQuestions?.length ?? 0} zamrznutih kandidata za izvlačenje pitanja.`} icon={<Calendar size={22} />} meta={!isNew ? <div className="header-meta"><StatusBadge label={statusLabel(session.data?.status ?? 'DRAFT')} variant={statusVariant(session.data?.status ?? 'DRAFT')} />{dirty ? <StatusBadge label="Nesačuvane izmene" variant="warning" /> : null}</div> : <StatusBadge label="Radna verzija" variant="pending" />} actions={<>{!isNew ? <Button variant="secondary" onClick={() => void navigate({ to: '/admin/sessions/$sessionId/monitor', params: { sessionId } })}>Praćenje uživo</Button> : null}{isNew ? <Button loading={create.isPending} onClick={() => create.mutate()}>Kreiraj test</Button> : editable ? <Button variant="secondary" loading={save.isPending} onClick={() => save.mutate()}>Sačuvaj izmene</Button> : null}{!isNew && session.data?.status === 'DRAFT' ? <Button loading={schedule.isPending} onClick={() => schedule.mutate()}>Zakaži</Button> : null}{!isNew && session.data?.status !== 'ARCHIVED' ? <Button variant="ghost" icon={<Trash size={16} />} onClick={() => setArchiveOpen(true)}>Arhiviraj</Button> : null}</>} />
      {oneTimePasscode ? <Surface padding="lg" radius="xl" className="passcode-reveal"><div><p className="eyebrow">ŠIFRA TESTA · PRIKAZUJE SE JEDNOM</p><h2>{oneTimePasscode}</h2><p>Sačuvajte ili podelite ovu šifru sada. Kasnije se iz bezbednosnih razloga ne može ponovo prikazati.</p></div><Button variant="secondary" icon={<Copy size={16} />} onClick={() => void navigator.clipboard.writeText(oneTimePasscode)}>Kopiraj šifru</Button></Surface> : null}
      <div className="session-layout">
        <div className="session-main">
          <Surface padding="lg" radius="xl" className="form-section"><div><p className="eyebrow">OSNOVNO</p><h2>Predmet i šablon</h2></div><div className="two-col"><div><FieldLabel htmlFor="session-subject">Predmet</FieldLabel><Select id="session-subject" disabled={!editable || !isNew} value={draft.subjectId} onChange={(event) => mark({ subjectId: event.target.value, templateVersionId: '', selectedStudentIds: [] })}><option value="">Izaberite predmet…</option>{subjects.data?.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} — {subject.name}</option>)}</Select></div><div><FieldLabel htmlFor="session-template">Objavljeni šablon</FieldLabel><Select id="session-template" disabled={!editable} value={draft.templateVersionId} onChange={(event) => mark({ templateVersionId: event.target.value })}><option value="">Izaberite šablon…</option>{publishedTemplates.map((template) => <option key={template.currentVersion!.id} value={template.currentVersion!.id}>{template.name} · v{template.currentVersion!.versionNumber}</option>)}</Select></div></div><div><FieldLabel htmlFor="session-title">Naziv testa</FieldLabel><Input id="session-title" disabled={!editable} value={draft.title} onChange={(event) => mark({ title: event.target.value })} placeholder="OIB · Eliminacioni test · Grupa 27" /></div></Surface>
          <Surface padding="lg" radius="xl" className="form-section"><div><p className="eyebrow">VREME</p><h2>Termin, trajanje i pokušaji</h2></div><div className="two-col"><div><FieldLabel htmlFor="session-opens">Otvara se</FieldLabel><Input id="session-opens" type="datetime-local" disabled={!editable} value={toLocalInput(draft.opensAt)} onChange={(event) => mark({ opensAt: fromLocalInput(event.target.value) })} /></div><div><FieldLabel htmlFor="session-closes">Zatvara se</FieldLabel><Input id="session-closes" type="datetime-local" disabled={!editable} value={toLocalInput(draft.closesAt)} onChange={(event) => mark({ closesAt: fromLocalInput(event.target.value) })} /></div></div><div className="two-col"><div><FieldLabel htmlFor="session-duration">Vreme za rad (minuta)</FieldLabel><Input id="session-duration" type="number" min="1" disabled={!editable} value={Math.round(draft.attemptDurationSeconds / 60)} onChange={(event) => mark({ attemptDurationSeconds: Number(event.target.value) * 60 })} /></div><div><FieldLabel htmlFor="session-attempts">Maksimalan broj pokušaja</FieldLabel><Input id="session-attempts" type="number" min="1" disabled={!editable} value={draft.maxAttemptsPerStudent} onChange={(event) => mark({ maxAttemptsPerStudent: Number(event.target.value) })} /></div></div></Surface>
          <Surface padding="lg" radius="xl" className="form-section"><div><p className="eyebrow">PRISTUP</p><h2>Ko može da započne test?</h2></div><div><FieldLabel htmlFor="session-roster-mode">Način pristupa</FieldLabel><Select id="session-roster-mode" disabled={!editable} value={draft.rosterMode} onChange={(event) => mark({ rosterMode: event.target.value as SessionDraft['rosterMode'], selectedStudentIds: [] })}><option value="ALL_ACTIVE_ENROLLMENTS">Otvoren pristup — student se sam evidentira</option><option value="SELECTED_STUDENTS">Samo izabrani studenti</option></Select></div>{draft.rosterMode === 'SELECTED_STUDENTS' ? <div className="student-picker"><div className="picker-head"><span>{draft.selectedStudentIds?.length ?? 0} izabrano</span><Button variant="link" size="xs" disabled={!editable} onClick={() => mark({ selectedStudentIds: students.data?.map((student) => student.id) ?? [] })}>Izaberi sve</Button></div>{students.isLoading ? <LoadingState size="compact" message="Učitavanje studenata…" /> : students.data?.map((student) => <label key={student.id}><input type="checkbox" disabled={!editable} checked={draft.selectedStudentIds?.includes(student.id) ?? false} onChange={(event) => mark({ selectedStudentIds: event.target.checked ? [...(draft.selectedStudentIds ?? []), student.id] : (draft.selectedStudentIds ?? []).filter((id) => id !== student.id) })} /><span><strong>{student.indexDisplay}</strong><small>{[student.firstName, student.lastName].filter(Boolean).join(' ') || 'Ime nije evidentirano'}</small></span></label>)}</div> : <Surface padding="md" radius="lg" className="open-access-note"><Users size={18} /><div><strong>Nema ručnog unosa studenata</strong><p>Student unosi ime, prezime i broj indeksa. Pri prvom pokretanju testa automatski se evidentira u sistemu i povezuje sa predmetom.</p></div></Surface>}</Surface>
          <Surface padding="lg" radius="xl" className="form-section"><div><p className="eyebrow">ZAŠTITA I REZULTATI</p><h2>Šifra i objavljivanje rezultata</h2></div><label className="setting-row"><span><strong>Šifra testa</strong><small>Student je unosi nakon izbora termina. Za otvoren pristup preporučena je šifra koju dobiju u učionici.</small></span><input type="checkbox" disabled={!editable || (!isNew && !draft.passcodeEnabled)} checked={draft.passcodeEnabled} onChange={(event) => mark({ passcodeEnabled: event.target.checked })} /></label><div><FieldLabel htmlFor="release-mode">Prikaz rezultata</FieldLabel><Select id="release-mode" disabled={!editable} value={draft.resultReleaseMode} onChange={(event) => mark({ resultReleaseMode: event.target.value as SessionDraft['resultReleaseMode'] })}><option value="HIDDEN">Sakriveno do ručne objave</option><option value="SCORE_ONLY">Samo osvojeni poeni</option><option value="FULL_REVIEW">Poeni i povratne informacije</option></Select></div>{!isNew && draft.passcodeEnabled ? <div className="passcode-status"><span><Key size={17} /><span><strong>Šifra je podešena</strong><small>Verzija {session.data?.passcodeVersion ?? 0}; otvoreni tekst šifre nije moguće pročitati iz baze.</small></span></span><Button variant="secondary" size="sm" loading={rotate.isPending} onClick={() => rotate.mutate()}>Promeni šifru</Button></div> : null}</Surface>
          <FormError message={error} />
        </div>
        <aside className="session-summary"><Surface padding="lg" radius="xl" className="sticky-summary"><p className="eyebrow">SAŽETAK TESTA</p><div className="session-summary-lines"><div><span>Šablon</span><strong>{selectedTemplate?.name ?? session.data?.templateVersion?.template?.name ?? 'Nije izabran'}</strong></div><div><span>Pitanja</span><strong>{selectedTemplate?.currentVersion?.questionCount ?? session.data?.templateVersion?.questionCount ?? '—'}</strong></div><div><span>Maksimalno poena</span><strong>{selectedTemplate?.currentVersion?.maxScore ? String(selectedTemplate.currentVersion.maxScore) : session.data?.templateVersion?.maxScore ? String(session.data.templateVersion.maxScore) : '—'}</strong></div><div><span>Trajanje</span><strong>{Math.round(draft.attemptDurationSeconds / 60)} min</strong></div><div><span>Pristup</span><strong>{draft.rosterMode === 'SELECTED_STUDENTS' ? `${draft.selectedStudentIds?.length ?? 0} izabranih` : 'Otvoren'}</strong></div></div>{!isNew && session.data?.status === 'SCHEDULED' ? <p className="validation-good"><CheckCircle size={16} /> Skup revizija pitanja je zamrznut</p> : <p className="muted">Pri zakazivanju sistem ponovo proverava šablon i zamrzava skup revizija pitanja za ovaj termin.</p>}</Surface></aside>
      </div>
      <BaseModal isOpen={archiveOpen} onClose={() => setArchiveOpen(false)} title="Arhivirati test?" subtitle="Test više neće biti dostupan za redovan rad, ali istorijski pokušaji ostaju sačuvani." size="sm" footer={<><Button variant="secondary" onClick={() => setArchiveOpen(false)}>Otkaži</Button><Button variant="danger" loading={archive.isPending} onClick={() => archive.mutate()}>Arhiviraj test</Button></>}><p className="muted">Arhiviranje ne briše pokušaje, odgovore ni rezultate.</p></BaseModal>
    </section>
  );
}
