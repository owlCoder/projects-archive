import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BaseModal, Button, CheckCircle, Clock, GraduationCap, InfoBanner, Input, Moon, StatusBadge, Sun, Surface, Textarea } from '@tapizlabs/ui';
import { api } from '../shared/api/client.js';
import { clearAttemptDrafts, clearLocalDraft, getPendingDrafts, writeLocalDraft } from '../features/exam-taking/local-drafts.js';

type Question = {
  id: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'SHORT_TEXT' | 'LONG_TEXT';
  prompt: string;
  helperText?: string | null;
  options?: { id: string; text: string }[];
  maxPoints: number;
  answer?: Record<string, unknown> | null;
};
type Attempt = { id: string; status: string; expiresAt: string; serverTime: string; questions: Question[] };
type Session = { id: string; subject: string; title: string; durationMinutes?: number; passcodeRequired: boolean; accessMode?: 'OPEN' | 'RESTRICTED' };
type ReleasedResult = { subject: string; sessionTitle: string; finalScore: number | null; maxScore: number; percentage: number | null; questions: Array<{ order: number; points: number | null; maxPoints: number; feedback?: string | null }> };

const readSelected = (answer?: Record<string, unknown> | null) => {
  if (!answer) return [] as string[];
  if (Array.isArray(answer.selectedOptionIds)) return answer.selectedOptionIds.map(String);
  return typeof answer.selectedOptionId === 'string' ? [answer.selectedOptionId] : [];
};

export function StudentAppV2() {
  const [theme, setTheme] = useState(localStorage.getItem('qq-student-theme') ?? 'light');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [index, setIndex] = useState('');
  const [stage, setStage] = useState<'entry' | 'sessions' | 'preflight' | 'exam' | 'receipt'>('entry');
  const [attempt, setAttempt] = useState<Attempt>();
  const [current, setCurrent] = useState(0);
  const [saveState, setSaveState] = useState('Sačuvano');
  const [message, setMessage] = useState('');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionId, setSessionId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [submitOpen, setSubmitOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [result, setResult] = useState<ReleasedResult>();
  const textSaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const selectedSession = sessions.find((session) => session.id === sessionId);
  const setLocalAnswer = (questionId: string, answer: Record<string, unknown>) => setAttempt((value) => value ? { ...value, questions: value.questions.map((item) => item.id === questionId ? { ...item, answer } : item) } : value);

  async function persistAnswer(questionId: string, answer: Record<string, unknown>, clientRevision = Date.now()) {
    if (!attempt) return;
    writeLocalDraft(attempt.id, questionId, answer, clientRevision);
    setSaveState(navigator.onLine ? 'Čuvanje…' : 'Van mreže');
    try {
      await api(`/api/v1/student/attempts/${attempt.id}/answers/${questionId}`, { method: 'PUT', body: JSON.stringify({ clientRevision, answer }) });
      clearLocalDraft(attempt.id, questionId, clientRevision);
      setSaveState('Sačuvano');
    } catch {
      setSaveState(navigator.onLine ? 'Nije sinhronizovano' : 'Van mreže');
    }
  }

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('qq-student-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (stage !== 'exam') return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'exam' || !attempt) return;
    const send = (type: string) => void api(`/api/v1/student/attempts/${attempt.id}/events`, { method: 'POST', body: JSON.stringify({ type }) }).catch(() => undefined);
    const heartbeat = () => void api(`/api/v1/student/attempts/${attempt.id}/heartbeat`, { method: 'POST', body: '{}' }).catch(() => undefined);
    const visibility = () => send(document.hidden ? 'VISIBILITY_HIDDEN' : 'VISIBILITY_VISIBLE');
    const blur = () => send('WINDOW_BLUR');
    const focus = () => send('WINDOW_FOCUS');
    const copy = () => send('COPY');
    const paste = () => send('PASTE');
    const online = () => {
      send('RECONNECTED');
      for (const draft of getPendingDrafts(attempt.id, attempt.questions.map((item) => item.id))) {
        void persistAnswer(draft.questionId, draft.answer, draft.clientRevision);
      }
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    window.addEventListener('copy', copy);
    window.addEventListener('paste', paste);
    window.addEventListener('online', online);
    heartbeat();
    const heartbeatTimer = window.setInterval(heartbeat, 15_000);
    return () => {
      window.clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      window.removeEventListener('copy', copy);
      window.removeEventListener('paste', paste);
      window.removeEventListener('online', online);
    };
  }, [stage, attempt?.id]);

  useEffect(() => {
    if (stage !== 'exam' || !attempt) return;
    const pending = getPendingDrafts(attempt.id, attempt.questions.map((item) => item.id));
    if (!pending.length) return;
    const byQuestion = new Map(pending.map((draft) => [draft.questionId, draft]));
    setAttempt((value) => value ? { ...value, questions: value.questions.map((item) => byQuestion.has(item.id) ? { ...item, answer: byQuestion.get(item.id)!.answer } : item) } : value);
    if (navigator.onLine) for (const draft of pending) void persistAnswer(draft.questionId, draft.answer, draft.clientRevision);
  }, [stage, attempt?.id]);

  useEffect(() => () => { if (textSaveTimer.current) clearTimeout(textSaveTimer.current); }, []);
  useEffect(() => {
    if (stage !== 'receipt' || !attempt) return;
    void api<ReleasedResult>(`/api/v1/student/attempts/${attempt.id}/result`).then(setResult).catch(() => setResult(undefined));
  }, [stage, attempt?.id]);

  async function discover() {
    if (!firstName.trim() || !lastName.trim() || !index.trim()) {
      setMessage('Unesite ime, prezime i broj indeksa.');
      return;
    }
    try {
      setMessage('');
      const response = await api<{ sessions: Session[] }>('/api/v1/student/session-discovery', { method: 'POST', body: JSON.stringify({ index }) });
      setSessions(response.sessions);
      setSessionId(response.sessions[0]?.id ?? '');
      setStage('sessions');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Pronalaženje testova nije uspelo.');
    }
  }

  async function start() {
    try {
      setMessage('');
      const next = await api<Attempt>(`/api/v1/student/exam-sessions/${sessionId}/start`, {
        method: 'POST',
        body: JSON.stringify({ index, firstName, lastName, ...(passcode ? { passcode } : {}) }),
      });
      setAttempt(next);
      setCurrent(0);
      setNow(Date.now());
      setStage('exam');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Pokretanje testa nije uspelo.');
    }
  }

  const question = attempt?.questions[current];
  function saveChoice(optionId: string, checked: boolean) {
    if (!question) return;
    if (question.type === 'SINGLE_CHOICE') {
      const answer = { selectedOptionId: optionId };
      setLocalAnswer(question.id, answer);
      void persistAnswer(question.id, answer);
      return;
    }
    const selected = new Set(readSelected(question.answer));
    if (checked) selected.add(optionId); else selected.delete(optionId);
    const answer = { selectedOptionIds: [...selected] };
    setLocalAnswer(question.id, answer);
    void persistAnswer(question.id, answer);
  }

  function saveText(text: string) {
    if (!question || !attempt) return;
    const answer = { text };
    const revision = Date.now();
    setLocalAnswer(question.id, answer);
    writeLocalDraft(attempt.id, question.id, answer, revision);
    setSaveState(navigator.onLine ? 'Čuvanje…' : 'Van mreže');
    if (textSaveTimer.current) clearTimeout(textSaveTimer.current);
    textSaveTimer.current = setTimeout(() => void persistAnswer(question.id, answer, revision), 700);
  }

  async function submit() {
    if (!attempt) return;
    if (textSaveTimer.current) clearTimeout(textSaveTimer.current);
    try {
      for (const draft of getPendingDrafts(attempt.id, attempt.questions.map((item) => item.id))) {
        await api(`/api/v1/student/attempts/${attempt.id}/answers/${draft.questionId}`, { method: 'PUT', body: JSON.stringify({ clientRevision: draft.clientRevision, answer: draft.answer }) });
        clearLocalDraft(attempt.id, draft.questionId, draft.clientRevision);
      }
      await api(`/api/v1/student/attempts/${attempt.id}/submit`, { method: 'POST', body: '{}' });
      clearAttemptDrafts(attempt.id, attempt.questions.map((item) => item.id));
      setSaveState('Sačuvano');
      setSubmitOpen(false);
      setStage('receipt');
    } catch {
      setSaveState(navigator.onLine ? 'Nije sinhronizovano' : 'Van mreže');
      setSubmitOpen(false);
    }
  }

  const remainingSeconds = attempt ? Math.max(0, Math.ceil((new Date(attempt.expiresAt).getTime() - now) / 1000)) : 0;
  const timeLabel = `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`;

  if (stage === 'entry') return (
    <StudentFrame theme={theme} onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
      <div className="student-entry">
        <p className="eyebrow">PRISTUP TESTU</p>
        <h1>Prijava studenta</h1>
        <p className="student-lead">Nije potrebna prethodna registracija. Unesite svoje podatke, izaberite otvoren test i započnite rad.</p>
        <div className="student-identity-grid">
          <label className="student-field">Ime<Input value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" placeholder="Marko" /></label>
          <label className="student-field">Prezime<Input value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="family-name" placeholder="Marković" /></label>
        </div>
        <label className="student-field">Broj indeksa<Input value={index} onChange={(event) => setIndex(event.target.value)} autoComplete="off" placeholder="RA 101/2023" /></label>
        {message ? <p role="alert" className="student-error">{message}</p> : null}
        <Button size="lg" onClick={() => void discover()}>Pronađi testove</Button>
      </div>
    </StudentFrame>
  );

  if (stage === 'sessions') return (
    <StudentFrame theme={theme} onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
      <div className="student-entry wide">
        <p className="eyebrow">DOSTUPNO SADA</p>
        <h1>Izaberite test</h1>
        <p className="student-lead">{firstName} {lastName} · {index}</p>
        {!sessions.length ? <Surface padding="lg" radius="xl"><p className="muted">Trenutno nema otvorenih testova za ovaj indeks.</p><Button variant="secondary" onClick={() => setStage('entry')}>Promeni podatke</Button></Surface> : <div className="session-list">{sessions.map((session) => <Surface key={session.id} padding="lg" radius="xl" className="student-session"><div><div className="session-badges"><StatusBadge label={session.subject} variant="info" />{session.accessMode === 'OPEN' ? <StatusBadge label="Otvoren pristup" variant="success" /> : <StatusBadge label="Pristup sa spiska" variant="default" />}</div><h2>{session.title}</h2><p>{session.durationMinutes ? `${session.durationMinutes} minuta · ` : ''}{session.passcodeRequired ? 'potrebna šifra testa' : 'bez šifre testa'}</p></div><Button onClick={() => { setSessionId(session.id); setStage('preflight'); }}>Nastavi</Button></Surface>)}</div>}
      </div>
    </StudentFrame>
  );

  if (stage === 'preflight') return (
    <StudentFrame theme={theme} onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
      <div className="student-entry wide">
        <p className="eyebrow">PRE POČETKA</p>
        <h1>{selectedSession?.title ?? 'Priprema testa'}</h1>
        <div className="preflight-grid"><Surface padding="lg" radius="xl"><Clock size={20} /><strong>{selectedSession?.durationMinutes ?? 'Ograničeno'} minuta za rad</strong><p>Vreme kontroliše server.</p></Surface><Surface padding="lg" radius="xl"><CheckCircle size={20} /><strong>Odgovori se automatski čuvaju</strong><p>Nesačuvani odgovor ostaje lokalno i ponovo se šalje kada se veza vrati.</p></Surface></div>
        <InfoBanner title="Signali služe samo za pregled" description="Promene fokusa, kopiranje i lepljenje mogu biti evidentirani. Ti događaji ne umanjuju automatski broj poena." />
        {selectedSession?.passcodeRequired ? <label className="student-field">Šifra testa<Input value={passcode} onChange={(event) => setPasscode(event.target.value)} autoComplete="off" /></label> : null}
        {message ? <p role="alert" className="student-error">{message}</p> : null}
        <div className="student-actions"><Button variant="secondary" onClick={() => setStage('sessions')}>Nazad</Button><Button size="lg" onClick={() => void start()}>Započni test</Button></div>
      </div>
    </StudentFrame>
  );

  if (stage === 'receipt') return (
    <StudentFrame theme={theme} onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
      <div className="student-entry receipt"><span className="receipt-mark"><CheckCircle size={30} /></span><p className="eyebrow">TEST JE PREDAT</p><h1>{result ? 'Rezultat je dostupan' : 'Odgovori su primljeni'}</h1>{result ? <><p className="student-lead">{result.subject} · {result.sessionTitle}</p><Surface padding="lg" radius="xl"><strong className="result-score">{result.finalScore ?? '—'} / {result.maxScore}</strong><p className="muted">{result.percentage === null ? 'Čeka se završni pregled.' : `${result.percentage.toFixed(1)}%`}</p>{result.questions.some((item) => item.feedback) ? <div className="result-feedback">{result.questions.filter((item) => item.feedback).map((item) => <p key={item.order}><strong>Pitanje {item.order + 1}:</strong> {item.feedback}</p>)}</div> : null}</Surface></> : <><p className="student-lead">Test je uspešno predat. Rezultat još nije objavljen ili tekstualni odgovori čekaju pregled asistenta.</p><StatusBadge label="Predato" variant="success" /></>}</div>
    </StudentFrame>
  );

  if (!attempt || !question) return null;
  const answered = attempt.questions.filter((item) => item.answer).length;
  const timerTone = remainingSeconds < 60 ? 'critical' : remainingSeconds < 300 ? 'warning' : '';
  const selected = readSelected(question.answer);
  return (
    <section className="exam-shell">
      <header className="exam-topbar"><div className="exam-identity"><span className="brand-mark"><GraduationCap size={17} /></span><span><strong>Quick Quiz</strong><small>{selectedSession?.subject ?? 'Test'} · {selectedSession?.title ?? 'Provera znanja'}</small></span></div><span className={`save-state ${saveState !== 'Sačuvano' ? 'pending' : ''}`}>{saveState === 'Sačuvano' ? '✓ Sačuvano' : saveState}</span><time className={timerTone}>{timeLabel}</time></header>
      <nav className="question-nav" aria-label="Navigacija kroz pitanja">{attempt.questions.map((item, position) => <button type="button" className={position === current ? 'current' : item.answer ? 'answered' : ''} onClick={() => setCurrent(position)} key={item.id}><span>{String(position + 1).padStart(2, '0')}</span>{item.answer ? <CheckCircle size={13} /> : null}</button>)}</nav>
      <main className="exam-question"><div className="question-meta">Pitanje {current + 1} od {attempt.questions.length}<span>{question.maxPoints} poena</span></div><h1>{question.prompt}</h1>{question.helperText ? <p className="question-helper">{question.helperText}</p> : null}<div className="answer-area">{question.options?.map((choice) => <label className="exam-option" key={choice.id}><input type={question.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'} name={question.id} checked={selected.includes(choice.id)} onChange={(event) => saveChoice(choice.id, event.target.checked)} /><span>{choice.text}</span></label>)}{question.type === 'SHORT_TEXT' || question.type === 'LONG_TEXT' ? <Textarea rows={question.type === 'LONG_TEXT' ? 10 : 4} value={typeof question.answer?.text === 'string' ? question.answer.text : ''} onChange={(event) => saveText(event.target.value)} placeholder="Unesite odgovor…" /> : null}</div><div className="exam-actions"><Button variant="secondary" disabled={current === 0} onClick={() => setCurrent((value) => Math.max(0, value - 1))}>Prethodno</Button><span>{answered}/{attempt.questions.length} odgovoreno</span>{current < attempt.questions.length - 1 ? <Button onClick={() => setCurrent((value) => value + 1)}>Sledeće</Button> : <Button onClick={() => setSubmitOpen(true)}>Predaj test</Button>}</div></main>
      <BaseModal isOpen={submitOpen} onClose={() => setSubmitOpen(false)} title="Predaja testa" footer={<><Button variant="secondary" onClick={() => setSubmitOpen(false)}>Nastavi rad</Button><Button onClick={() => void submit()}>Predaj test</Button></>}><p>Odgovorili ste na {answered} od {attempt.questions.length} pitanja. Posle predaje više nećete moći da menjate odgovore.</p></BaseModal>
    </section>
  );
}

function StudentFrame({ children, theme, onTheme }: { children: ReactNode; theme: string; onTheme: () => void }) {
  return <section className="student-shell"><header className="student-header"><div className="student-brand"><span className="brand-mark"><GraduationCap size={18} /></span><span><strong>Quick Quiz</strong><small>Platforma za proveru znanja</small></span></div><Button variant="ghost" size="sm" icon={theme === 'light' ? <Moon size={16} /> : <Sun size={16} />} onClick={onTheme}>{theme === 'light' ? 'Tamna tema' : 'Svetla tema'}</Button></header><main className="student-main">{children}</main></section>;
}
