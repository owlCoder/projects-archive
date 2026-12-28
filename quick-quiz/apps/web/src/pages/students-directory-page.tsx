import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, EmptyState, ErrorState, Input, LoadingState, PageHeader, StatusBadge, Surface } from '@tapizlabs/ui';
import { listStudents } from '../features/student-management/api/student-api.js';
import { getStudentHistory, type StudentHistoryAttempt, type StudentHistoryQuestion } from '../features/student-management/api/student-history-api.js';

const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('sr-Latn-RS') : '—';
const statusLabel = (value: string) => ({ IN_PROGRESS: 'U toku', SUBMITTED: 'Predato', AUTO_SUBMITTED: 'Automatski predato', GRADED: 'Ocenjeno', INVALIDATED: 'Poništeno', NEEDS_REVIEW: 'Čeka pregled', AUTO_GRADED: 'Automatski ocenjeno', NOT_READY: 'Nije spremno' }[value] ?? value);
const statusVariant = (value: string) => value === 'GRADED' || value === 'AUTO_GRADED' ? 'success' as const : value === 'IN_PROGRESS' ? 'active' as const : value === 'NEEDS_REVIEW' ? 'warning' as const : value === 'INVALIDATED' ? 'inactive' as const : 'default' as const;

function answerText(question: StudentHistoryQuestion) {
  const answer = question.answer;
  if (!answer || typeof answer !== 'object') return 'Bez odgovora';
  const record = answer as Record<string, unknown>;
  if (typeof record.text === 'string') return record.text || 'Bez odgovora';
  const ids = Array.isArray(record.selectedOptionIds) ? record.selectedOptionIds.map(String) : typeof record.selectedOptionId === 'string' ? [record.selectedOptionId] : [];
  if (!ids.length) return 'Bez odgovora';
  const optionMap = new Map(question.options.map((option) => [option.id, option.text]));
  return ids.map((id) => optionMap.get(id) ?? id).join(', ');
}

export function StudentsDirectoryPage({ onOpen }: { onOpen: (id: string) => void }) {
  const [search, setSearch] = useState('');
  const students = useQuery({ queryKey: ['students', 'directory', search], queryFn: () => listStudents(search) });
  return (
    <section className="cms-page">
      <PageHeader title="Studenti" subtitle="Automatski evidentirani studenti" description="Studenti se kreiraju kada prvi put pristupe otvorenom testu. Nije potrebno ručno održavati spisak za svaki predmet." />
      <Surface padding="md" radius="xl" className="directory-toolbar"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pretraži po indeksu, imenu ili prezimenu…" /></Surface>
      {students.isLoading ? <LoadingState message="Učitavanje studenata…" /> : students.isError ? <ErrorState error={students.error instanceof Error ? students.error : new Error('Studenti nisu učitani.')} /> : !students.data?.length ? <EmptyState title="Još nema evidentiranih studenata" description="Student će se pojaviti ovde čim prvi put pokrene otvoren test." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Broj indeksa</th><th>Student</th><th>Predmeti</th><th></th></tr></thead><tbody>{students.data.map((student) => <tr key={student.id} className="clickable-row" onClick={() => onOpen(student.id)}><td><strong>{student.indexDisplay}</strong></td><td>{[student.firstName, student.lastName].filter(Boolean).join(' ') || 'Ime nije evidentirano'}</td><td>{student.enrollments.filter((item) => item.isActive).map((item) => item.subject.code).join(', ') || '—'}</td><td><Button variant="link" size="xs" onClick={(event) => { event.stopPropagation(); onOpen(student.id); }}>Otvori dosije</Button></td></tr>)}</tbody></table></div></Surface>}
    </section>
  );
}

type GroupedSubject = { id: string; code: string; name: string; attempts: StudentHistoryAttempt[] };

export function StudentDossierPage({ studentId, onBack, onOpenAttempt }: { studentId: string; onBack: () => void; onOpenAttempt: (attemptId: string) => void }) {
  const history = useQuery({ queryKey: ['student-history', studentId], queryFn: () => getStudentHistory(studentId) });
  const subjects = useMemo<GroupedSubject[]>(() => {
    if (!history.data) return [];
    const bySubject = new Map<string, GroupedSubject>();
    for (const subject of history.data.subjects) bySubject.set(subject.id, { id: subject.id, code: subject.code, name: subject.name, attempts: [] });
    for (const attempt of history.data.attempts) {
      const group = bySubject.get(attempt.subjectId) ?? { id: attempt.subjectId, code: attempt.subjectCode, name: attempt.subjectName, attempts: [] };
      group.attempts.push(attempt);
      bySubject.set(attempt.subjectId, group);
    }
    return [...bySubject.values()].sort((a, b) => a.code.localeCompare(b.code, 'sr'));
  }, [history.data]);

  if (history.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje dosijea studenta…" /></section>;
  if (history.isError || !history.data) return <section className="cms-page"><ErrorState error={new Error('Dosije studenta nije moguće učitati.')} /></section>;
  const student = history.data;
  const lastAttempt = student.attempts[0];
  return (
    <section className="cms-page student-dossier-page">
      <Button variant="link" onClick={onBack}>← Studenti</Button>
      <PageHeader title={[student.firstName, student.lastName].filter(Boolean).join(' ') || student.indexDisplay} subtitle={student.indexDisplay} description="Istorija je grupisana po predmetu, testu i pokušaju. Podaci se popunjavaju automatski kroz stvarne studentske pokušaje." />
      <div className="dossier-summary"><Surface padding="md" radius="lg"><small>Predmeti</small><strong>{subjects.length}</strong></Surface><Surface padding="md" radius="lg"><small>Pokušaji</small><strong>{student.attempts.length}</strong></Surface><Surface padding="md" radius="lg"><small>Poslednja aktivnost</small><strong>{lastAttempt ? dateTime(lastAttempt.submittedAt ?? lastAttempt.startedAt) : '—'}</strong></Surface></div>
      {!subjects.length ? <EmptyState title="Nema aktivnosti" description="Student još nema pokušaje ni predmete povezane sa svojim nalogom." /> : <div className="tree-stack">{subjects.map((subject) => <details className="tree-node tree-subject" key={subject.id} open><summary><span><strong>{subject.code}</strong><small>{subject.name}</small></span><span className="tree-count">{subject.attempts.length} pokušaja</span></summary><div className="tree-children">{groupBySession(subject.attempts).map(([sessionTitle, attempts]) => <details className="tree-node tree-session" key={sessionTitle} open><summary><span><strong>{sessionTitle}</strong><small>{attempts.length} pokušaja</small></span></summary><div className="tree-children">{attempts.map((attempt) => <AttemptNode key={attempt.id} attempt={attempt} onOpenAttempt={onOpenAttempt} />)}</div></details>)}</div></details>)}</div>}
    </section>
  );
}

function groupBySession(attempts: StudentHistoryAttempt[]) {
  const groups = new Map<string, StudentHistoryAttempt[]>();
  for (const attempt of attempts) groups.set(attempt.sessionTitle, [...(groups.get(attempt.sessionTitle) ?? []), attempt]);
  return [...groups.entries()];
}

function AttemptNode({ attempt, onOpenAttempt }: { attempt: StudentHistoryAttempt; onOpenAttempt: (attemptId: string) => void }) {
  const answered = attempt.questions.filter((question) => question.answer).length;
  const maxPoints = attempt.questions.reduce((sum, question) => sum + question.maxPoints, 0);
  return <details className="tree-node tree-attempt"><summary><span><strong>Pokušaj {attempt.attemptNumber}</strong><small>{dateTime(attempt.startedAt)} · {answered}/{attempt.questions.length} odgovoreno</small></span><span className="attempt-summary"><StatusBadge label={statusLabel(attempt.status)} variant={statusVariant(attempt.status)} /><strong>{attempt.finalScore ?? attempt.autoScore ?? '—'} / {maxPoints}</strong></span></summary><div className="attempt-body"><div className="attempt-facts"><span><small>Početak</small><strong>{dateTime(attempt.startedAt)}</strong></span><span><small>Predaja</small><strong>{dateTime(attempt.submittedAt)}</strong></span><span><small>Ocenjivanje</small><strong>{statusLabel(attempt.gradingStatus)}</strong></span><span><small>Signali</small><strong>{attempt.events.length}</strong></span></div><div className="attempt-section"><div className="attempt-section-head"><div><p className="eyebrow">ODGOVORI</p><h3>Pitanja i odgovori</h3></div><Button variant="secondary" size="sm" onClick={() => onOpenAttempt(attempt.id)}>Otvori pregled ocenjivanja</Button></div><div className="question-tree">{attempt.questions.map((question) => <details key={question.id} className="question-history"><summary><span>{question.order + 1}. {question.prompt}</span><strong>{question.awardedPoints ?? '—'} / {question.maxPoints}</strong></summary><div className="question-history-body"><p><small>Odgovor studenta</small>{answerText(question)}</p>{question.feedback ? <p><small>Povratna informacija</small>{question.feedback}</p> : null}</div></details>)}</div></div><div className="attempt-section"><p className="eyebrow">AKTIVNOST</p><h3>Vremenska linija događaja</h3>{attempt.events.length ? <ol className="activity-timeline">{attempt.events.map((event) => <li key={event.id}><time>{dateTime(event.receivedAt)}</time><span>{signalLabel(event.type)}</span></li>)}</ol> : <p className="muted">Nema zabeleženih signala za ovaj pokušaj.</p>}</div></div></details>;
}

const signalLabel = (type: string) => ({ VISIBILITY_HIDDEN: 'Kartica sakrivena', VISIBILITY_VISIBLE: 'Kartica ponovo vidljiva', WINDOW_BLUR: 'Prozor izgubio fokus', WINDOW_FOCUS: 'Prozor ponovo u fokusu', COPY: 'Kopiranje', PASTE: 'Lepljenje', RECONNECTED: 'Veza ponovo uspostavljena', FULLSCREEN_EXIT: 'Napušten prikaz preko celog ekrana' }[type] ?? type);
