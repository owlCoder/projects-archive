import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BaseModal, Button, CheckCircle, Clock, GraduationCap, InfoBanner, Input, Moon, StatusBadge, Sun, Surface, Textarea } from '@tapizlabs/ui';
import { api } from '../shared/api/client.js';
import { clearAttemptDrafts, clearLocalDraft, getPendingDrafts, writeLocalDraft } from '../features/exam-taking/local-drafts.js';

type Question = { id: string; type: string; prompt: string; helperText?: string | null; options?: { id: string; text: string }[]; maxPoints: number; answer?: Record<string, unknown> | null };
type Attempt = { id: string; expiresAt: string; questions: Question[] };
type Session = { id: string; subject: string; title: string; durationMinutes?: number; passcodeRequired: boolean };
type ReleasedResult = { subject: string; sessionTitle: string; finalScore: number | null; maxScore: number; percentage: number | null; questions: Array<{ order: number; points: number | null; maxPoints: number; feedback?: string | null }> };

export function StudentApp() {
  const [theme, setTheme] = useState(localStorage.getItem('qq-student-theme') ?? 'light');
  const [index, setIndex] = useState('SW-42/2024');
  const [stage, setStage] = useState<'entry' | 'sessions' | 'preflight' | 'exam' | 'receipt'>('entry');
  const [attempt, setAttempt] = useState<Attempt>();
  const [current, setCurrent] = useState(0);
  const [save, setSave] = useState('Saved');
  const [message, setMessage] = useState('');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionId, setSessionId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [submitOpen, setSubmitOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [result, setResult] = useState<ReleasedResult>();
  const textSaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const setLocalAnswer = (questionId: string, answer: Record<string, unknown>) => setAttempt((currentAttempt) => currentAttempt ? { ...currentAttempt, questions: currentAttempt.questions.map((item) => item.id === questionId ? { ...item, answer } : item) } : currentAttempt);

  async function persistAnswer(questionId: string, answer: Record<string, unknown>, clientRevision = Date.now()) {
    if (!attempt) return;
    writeLocalDraft(attempt.id, questionId, answer, clientRevision);
    setSave(navigator.onLine ? 'Saving…' : 'Offline');
    try {
      await api(`/api/v1/student/attempts/${attempt.id}/answers/${questionId}`, { method: 'PUT', body: JSON.stringify({ clientRevision, answer }) });
      clearLocalDraft(attempt.id, questionId, clientRevision);
      setSave('Saved');
    } catch {
      setSave(navigator.onLine ? 'Unsynced' : 'Offline');
    }
  }

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('qq-student-theme', theme);
  }, [theme]);
  useEffect(() => { if (stage !== 'exam') return; const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, [stage]);
  useEffect(() => {
    if (stage !== 'exam' || !attempt) return;
    const send = (type: string) => void api(`/api/v1/student/attempts/${attempt.id}/events`, { method: 'POST', body: JSON.stringify({ type }) }).catch(() => undefined);
    const heartbeat = () => void api(`/api/v1/student/attempts/${attempt.id}/heartbeat`, { method: 'POST', body: '{}' }).catch(() => undefined);
    const visibility = () => send(document.hidden ? 'VISIBILITY_HIDDEN' : 'VISIBILITY_VISIBLE');
    const blur = () => send('WINDOW_BLUR');
    const focus = () => send('WINDOW_FOCUS');
    const copy = () => send('COPY');
    const paste = () => send('PASTE');
    const reconnected = () => {
      send('RECONNECTED');
      const pending = getPendingDrafts(attempt.id, attempt.questions.map((item) => item.id));
      for (const draft of pending) {
        void api(`/api/v1/student/attempts/${attempt.id}/answers/${draft.questionId}`, { method: 'PUT', body: JSON.stringify({ clientRevision: draft.clientRevision, answer: draft.answer }) })
          .then(() => { clearLocalDraft(attempt.id, draft.questionId, draft.clientRevision); setSave('Saved'); })
          .catch(() => setSave('Unsynced'));
      }
    };
    window.addEventListener('blur', blur); window.addEventListener('focus', focus); window.addEventListener('copy', copy); window.addEventListener('paste', paste); window.addEventListener('online', reconnected);
    document.addEventListener('visibilitychange', visibility);
    heartbeat(); const interval = window.setInterval(heartbeat, 15_000);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); window.removeEventListener('copy', copy); window.removeEventListener('paste', paste); window.removeEventListener('online', reconnected); };
  }, [stage, attempt]);
  useEffect(() => {
    if (stage !== 'exam' || !attempt) return;
    const pending = getPendingDrafts(attempt.id, attempt.questions.map((item) => item.id));
    if (!pending.length) return;
    const byQuestion = new Map(pending.map((draft) => [draft.questionId, draft]));
    setAttempt((currentAttempt) => currentAttempt ? { ...currentAttempt, questions: currentAttempt.questions.map((item) => byQuestion.has(item.id) ? { ...item, answer: byQuestion.get(item.id)!.answer } : item) } : currentAttempt);
    setSave(navigator.onLine ? 'Saving…' : 'Offline');
    if (navigator.onLine) {
      for (const draft of pending) void persistAnswer(draft.questionId, draft.answer, draft.clientRevision);
    }
  // Recovery runs when a concrete attempt is opened; question edits do not retrigger it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, attempt?.id]);
  useEffect(() => () => { if (textSaveTimer.current) clearTimeout(textSaveTimer.current); }, []);
  useEffect(() => { if (stage !== 'receipt' || !attempt) return; void api<ReleasedResult>(`/api/v1/student/attempts/${attempt.id}/result`).then(setResult).catch(() => setResult(undefined)); }, [stage, attempt]);

  const selectedSession = sessions.find((session) => session.id === sessionId);
  const begin = async () => {
    try {
      setMessage('');
      const result = await api<{ sessions: Session[] }>('/api/v1/student/session-discovery', { method: 'POST', body: JSON.stringify({ index }) });
      setSessions(result.sessions);
      setSessionId(result.sessions[0]?.id ?? '');
      setStage('sessions');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to continue'); }
  };
  const start = async () => {
    try {
      setMessage('');
      const nextAttempt = await api<Attempt>(`/api/v1/student/exam-sessions/${sessionId}/start`, { method: 'POST', body: JSON.stringify({ index, ...(passcode ? { passcode } : {}) }) });
      setAttempt(nextAttempt);
      setCurrent(0);
      setStage('exam');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to start the exam.'); }
  };
  const question = attempt?.questions[current];
  const saveChoice = (answer: Record<string, unknown>) => { if (!question) return; setLocalAnswer(question.id, answer); void persistAnswer(question.id, answer); };
  const saveText = (text: string) => {
    if (!question || !attempt) return;
    const answer = { text };
    const clientRevision = Date.now();
    setLocalAnswer(question.id, answer);
    writeLocalDraft(attempt.id, question.id, answer, clientRevision);
    setSave(navigator.onLine ? 'Saving…' : 'Offline');
    if (textSaveTimer.current) clearTimeout(textSaveTimer.current);
    textSaveTimer.current = setTimeout(() => void persistAnswer(question.id, answer, clientRevision), 700);
  };
  const submit = async () => {
    if (!attempt) return;
    if (textSaveTimer.current) clearTimeout(textSaveTimer.current);
    try {
      const pending = getPendingDrafts(attempt.id, attempt.questions.map((item) => item.id));
      for (const draft of pending) {
        await api(`/api/v1/student/attempts/${attempt.id}/answers/${draft.questionId}`, { method: 'PUT', body: JSON.stringify({ clientRevision: draft.clientRevision, answer: draft.answer }) });
        clearLocalDraft(attempt.id, draft.questionId, draft.clientRevision);
      }
      await api(`/api/v1/student/attempts/${attempt.id}/submit`, { method: 'POST', body: '{}' });
      clearAttemptDrafts(attempt.id, attempt.questions.map((item) => item.id));
      setSave('Saved');
      setSubmitOpen(false);
      setStage('receipt');
    } catch {
      setSave(navigator.onLine ? 'Unsynced' : 'Offline');
      setSubmitOpen(false);
    }
  };
  const remainingSeconds = attempt ? Math.max(0, Math.ceil((new Date(attempt.expiresAt).getTime() - now) / 1000)) : 0;
  const timeLabel = `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`;

  if (stage === 'entry') return <StudentFrame theme={theme} onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}><div className="student-entry"><p className="eyebrow">EXAM ACCESS</p><h1>Enter your student index</h1><p className="student-lead">We use your index only to find sittings you are eligible to take.</p><label className="student-field">Student index<Input value={index} onChange={(event) => setIndex(event.target.value)} placeholder="SW-42/2024" /></label>{message ? <p role="alert" className="student-error">{message}</p> : null}<Button size="lg" onClick={() => void begin()}>Continue</Button></div></StudentFrame>;
  if (stage === 'sessions') return <StudentFrame theme={theme} onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}><div className="student-entry wide"><p className="eyebrow">AVAILABLE NOW</p><h1>Choose a sitting</h1>{sessions.length === 0 ? <Surface padding="lg" radius="xl"><p className="muted">No open sessions are available for this index.</p><Button variant="secondary" onClick={() => setStage('entry')}>Try another index</Button></Surface> : <div className="session-list">{sessions.map((session) => <Surface key={session.id} padding="lg" radius="xl" className="student-session"><div><StatusBadge label={session.subject} variant="info" /><h2>{session.title}</h2><p>{session.durationMinutes ? `${session.durationMinutes} minutes · ` : ''}{session.passcodeRequired ? 'Passcode required' : 'No passcode required'}</p></div><Button onClick={() => { setSessionId(session.id); setStage('preflight'); }}>Continue</Button></Surface>)}</div>}</div></StudentFrame>;
  if (stage === 'preflight') return <StudentFrame theme={theme} onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}><div className="student-entry wide"><p className="eyebrow">BEFORE YOU BEGIN</p><h1>{selectedSession?.title ?? 'Exam preflight'}</h1><div className="preflight-grid"><Surface padding="lg" radius="xl"><Clock size={20} /><strong>{selectedSession?.durationMinutes ?? 'Timed'} minute assessment</strong><p>Time is enforced by the server, not by this browser clock.</p></Surface><Surface padding="lg" radius="xl"><CheckCircle size={20} /><strong>Answers save automatically</strong><p>Text answers are debounced and unsent drafts are recovered locally after a refresh or reconnect.</p></Surface></div><InfoBanner title="Review signals only" description="Focus and visibility events may be recorded for assistant review. They never automatically deduct points." />{selectedSession?.passcodeRequired ? <label className="student-field">Session passcode<Input value={passcode} onChange={(event) => setPasscode(event.target.value)} autoComplete="off" /></label> : null}{message ? <p role="alert" className="student-error">{message}</p> : null}<div className="student-actions"><Button variant="secondary" onClick={() => setStage('sessions')}>Back</Button><Button size="lg" onClick={() => void start()}>Start exam</Button></div></div></StudentFrame>;
  if (stage === 'receipt') return <StudentFrame theme={theme} onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}><div className="student-entry receipt"><span className="receipt-mark"><CheckCircle size={30} /></span><p className="eyebrow">SUBMITTED</p><h1>{result ? 'Result available' : 'Submission received'}</h1>{result ? <><p className="student-lead">{result.subject} · {result.sessionTitle}</p><Surface padding="lg" radius="xl"><strong className="result-score">{result.finalScore ?? '—'} / {result.maxScore}</strong><p className="muted">{result.percentage === null ? 'Awaiting final review.' : `${result.percentage.toFixed(1)}%`}</p>{result.questions.some(question => question.feedback) ? <div className="result-feedback">{result.questions.filter(question => question.feedback).map(question => <p key={question.order}><strong>Question {question.order + 1}:</strong> {question.feedback}</p>)}</div> : null}</Surface></> : <><p className="student-lead">Your answers were received. Results are not yet available; text answers may wait for assistant review.</p><StatusBadge label="Submitted" variant="success" /></>}</div></StudentFrame>;
  if (!attempt || !question) return null;
  const answered = attempt.questions.filter((item) => item.answer).length;
  const timerTone = remainingSeconds < 60 ? 'critical' : remainingSeconds < 300 ? 'warning' : '';
  return <section className="exam-shell"><header className="exam-topbar"><div className="exam-identity"><span className="brand-mark"><GraduationCap size={17} /></span><span><strong>Quick Quiz</strong><small>{selectedSession?.subject ?? 'Exam'} · {selectedSession?.title ?? 'Assessment'}</small></span></div><span className={`save-state ${save !== 'Saved' ? 'pending' : ''}`}>{save === 'Saved' ? '✓ Saved' : save}</span><time className={timerTone}>{timeLabel}</time></header><nav className="question-nav" aria-label="Question navigation">{attempt.questions.map((item, indexValue) => <button className={indexValue === current ? 'current' : item.answer ? 'answered' : ''} onClick={() => setCurrent(indexValue)} key={item.id}><span>{String(indexValue + 1).padStart(2, '0')}</span>{item.answer ? <CheckCircle size={13} /> : null}</button>)}</nav><main className="exam-question"><div className="question-meta">Question {current + 1} of {attempt.questions.length}<span>{question.maxPoints} points</span></div><h1>{question.prompt}</h1>{question.helperText ? <p className="question-helper">{question.helperText}</p> : null}<div className="answer-area">{question.options?.map((choice, indexValue) => <label className="exam-option" key={choice.id}><input type={question.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'} name={question.id} checked={question.type === 'MULTIPLE_CHOICE' ? ((question.answer?.selectedOptionIds as string[] | undefined) ?? []).includes(choice.id) : question.answer?.selectedOptionId === choice.id} onChange={(event) => saveChoice(question.type === 'MULTIPLE_CHOICE' ? { selectedOptionIds: event.target.checked ? [...((question.answer?.selectedOptionIds as string[] | undefined) ?? []), choice.id] : ((question.answer?.selectedOptionIds as string[] | undefined) ?? []).filter((id) => id !== choice.id) } : { selectedOptionId: choice.id })} /><span className="choice-letter">{String.fromCharCode(65 + indexValue)}</span><span>{choice.text}</span></label>)}{!question.options?.length ? <Textarea rows={question.type === 'LONG_TEXT' ? 10 : 5} value={(question.answer?.text as string | undefined) ?? ''} onChange={(event) => saveText(event.target.value)} placeholder="Type your answer…" /> : null}</div><footer className="exam-actions"><Button variant="secondary" disabled={!current} onClick={() => setCurrent(current - 1)}>Previous</Button><span>{answered} of {attempt.questions.length} answered</span>{current < attempt.questions.length - 1 ? <Button onClick={() => setCurrent(current + 1)}>Next</Button> : <Button onClick={() => setSubmitOpen(true)}>Submit test</Button>}</footer></main><BaseModal isOpen={submitOpen} onClose={() => setSubmitOpen(false)} title="Submit test?" subtitle={`${answered} of ${attempt.questions.length} questions are answered.`} size="sm" footer={<><Button variant="secondary" onClick={() => setSubmitOpen(false)}>Continue test</Button><Button onClick={() => void submit()}>Submit test</Button></>}><p className="muted">After submission you cannot change your answers.</p></BaseModal></section>;
}

function StudentFrame({ theme, onTheme, children }: { theme: string; onTheme: () => void; children: ReactNode }) {
  return <main className="student-page"><header className="student-topbar"><div className="student-brand"><span className="brand-mark"><GraduationCap size={18} /></span><strong>Quick Quiz</strong></div><Button variant="ghost" size="sm" icon={theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} onClick={onTheme}>{theme === 'dark' ? 'Light' : 'Dark'}</Button></header>{children}</main>;
}
