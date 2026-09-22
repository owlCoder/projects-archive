import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { BaseModal, Button, EmptyState, ErrorState, FieldLabel, FormError, Input, LoadingState, PageHeader, StatusBadge, Surface, Textarea } from '@tapizlabs/ui';
import { api } from '../shared/api/client.js';

type Grade = { autoScore?: number | null; finalScore?: number | null; assistantScore?: number | null; feedback?: string | null; reviewStatus: string; revision: number; aiSuggestedScore?: number | null; aiSuggestedFeedback?: string | null };
type QueueItem = { id: string; status: string; gradingStatus: string; finalScore?: number | null; submittedAt?: string; student: { indexDisplay: string; firstName?: string; lastName?: string }; session: { id: string; title: string; subject: { code: string } }; questions: Array<{ maxPoeni: number; grade?: Grade | null }>; events: unknown[] };
type ReviewQuestion = { id: string; orderIndex: number; maxPoeni: number; presentationSnapshotJson: { type: string; prompt: string; helperText?: string }; answer?: { answerJson: { text?: string; selectedOptionId?: string; selectedOptionIds?: string[] } } | null; grade?: Grade | null };
type Review = Omit<QueueItem, 'questions' | 'events'> & { questions: ReviewQuestion[]; events: Array<{ id: string; type: string; receivedAtServer: string }> };
type Result = QueueItem;
type AiPreviewRow = { line: number; status: string; message: string; attemptQuestionId?: string; suggestedScore?: number; maxPoeni?: number; prompt?: string };
type AiPreview = { rows: AiPreviewRow[]; ready: number; issues: number };
type AiImportResult = { imported: number; failures: Array<{ line: number; message: string }> };

const err = (error: unknown) => error instanceof Error ? error.message : 'Zahtev nije moguće završiti.';
const score = (items: Array<{ maxPoeni: number; grade?: Grade | null }>) => items.reduce((sum, item) => sum + Number(item.grade?.finalScore ?? 0), 0);
const max = (items: Array<{ maxPoeni: number }>) => items.reduce((sum, item) => sum + item.maxPoeni, 0);
const statusLabel = (value: string) => ({
  IN_PROGRESS: 'U toku',
  SUBMITTED: 'Predato',
  AUTO_SUBMITTED: 'Automatski predato',
  NEEDS_REVIEW: 'Čeka pregled',
  AUTO_GRADED: 'Automatski ocenjeno',
  GRADED: 'Ocenjeno',
  ASSISTANT_FINAL: 'Zaključeno',
  AI_SUGGESTION: 'AI predlog',
  DRAFT: 'Radna ocena',
  INVALIDATED: 'Poništeno',
}[value] ?? value.replaceAll('_', ' '));
const status = (value: string) => <StatusBadge label={statusLabel(value)} variant={value === 'GRADED' || value === 'AUTO_GRADED' || value === 'ASSISTANT_FINAL' ? 'success' : value === 'NEEDS_REVIEW' || value === 'AI_SUGGESTION' ? 'warning' : 'info'} />;
const signalLabel = (value: string) => ({ VISIBILITY_HIDDEN: 'Kartica sakrivena', VISIBILITY_VISIBLE: 'Kartica ponovo vidljiva', WINDOW_BLUR: 'Prozor izgubio fokus', WINDOW_FOCUS: 'Prozor ponovo u fokusu', COPY: 'Kopiranje', PASTE: 'Lepljenje', RECONNECTED: 'Veza ponovo uspostavljena', FULLSCREEN_EXIT: 'Napušten prikaz preko celog ekrana' }[value] ?? value.replaceAll('_', ' '));
const aiStatusLabel = (value: string) => ({ READY: 'Spremno', INVALID_JSON: 'Neispravan JSON', INVALID_SCHEMA: 'Neispravna šema', NOT_FOUND: 'Nije pronađeno', NOT_TEXT: 'Nije tekstualno pitanje', OUT_OF_RANGE: 'Van opsega', DUPLICATE: 'Duplikat', ALREADY_FINAL: 'Već zaključeno' }[value] ?? value.replaceAll('_', ' '));

export function GradingPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [aiImport, setAiImport] = useState(false);
  const queue = useQuery({ queryKey: ['grading', search], queryFn: () => api<QueueItem[]>(`/api/v1/admin/grading?search=${encodeURIComponent(search)}`) });
  return <section className="cms-page">
    <PageHeader title="Ocenjivanje" subtitle="Red za pregled" description="Pregledajte predate odgovore i zaključite tekstualna pitanja bez izmene nepromenljivog snimka testa." actions={<div className="flex gap-2"><Button variant="secondary" onClick={() => window.open('/api/v1/admin/grading/ai/export', '_blank')}>Izvezi JSONL</Button><Button onClick={() => setAiImport(true)}>Uvezi AI predloge</Button></div>} />
    <div className="data-toolbar"><Input aria-label="Pretraga reda za ocenjivanje" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pretražite indeks ili studenta" /><span /></div>
    {queue.isLoading ? <LoadingState message="Učitavanje reda za pregled…" /> : queue.isError ? <ErrorState error={queue.error as Error} /> : !queue.data?.length ? <EmptyState title="Nema predatih pokušaja za pregled" description="Pokušaji koji zahtevaju pregled pojaviće se ovde nakon predaje." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Student</th><th>Test</th><th>Predato</th><th>Automatski poeni</th><th>Status ocene</th><th>Signali</th></tr></thead><tbody>{queue.data.map((item) => <tr key={item.id} className="clickable-row" onClick={() => void navigate({ to: '/admin/grading/$attemptId', params: { attemptId: item.id } })}><td><div className="primary-cell"><strong>{item.student.indexDisplay}</strong><small>{[item.student.firstName, item.student.lastName].filter(Boolean).join(' ')}</small></div></td><td>{item.session.subject.code} · {item.session.title}</td><td>{item.submittedAt ? new Date(item.submittedAt).toLocaleString('sr-RS') : '—'}</td><td>{score(item.questions)} / {max(item.questions)}</td><td>{status(item.gradingStatus)}</td><td>{item.events.length}</td></tr>)}</tbody></table></div></Surface>}
    <AiImportModal open={aiImport} onClose={() => setAiImport(false)} />
  </section>;
}

export function AttemptReviewPage({ attemptId }: { attemptId: string }) {
  const queryClient = useQueryClient();
  const review = useQuery({ queryKey: ['attempt-review', attemptId], queryFn: () => api<Review>(`/api/v1/admin/grading/${attemptId}`) });
  if (review.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje pregleda pokušaja…" /></section>;
  if (review.isError || !review.data) return <section className="cms-page"><ErrorState error={review.error as Error ?? new Error('Pregled pokušaja nije moguće učitati.')} /></section>;
  const attempt = review.data;
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['attempt-review', attemptId] }); void queryClient.invalidateQueries({ queryKey: ['grading'] }); };
  return <section className="cms-page">
    <PageHeader title={`${attempt.student.indexDisplay} · pregled`} subtitle={`${attempt.session.subject.code} · ${attempt.session.title}`} description={`${statusLabel(attempt.status)} · ${score(attempt.questions)} od ${max(attempt.questions)} poena`} meta={status(attempt.gradingStatus)} />
    <div className="review-layout"><main className="review-stream">{attempt.questions.map((question) => <QuestionReview key={question.id} question={question} onSaved={refresh} />)}</main><aside className="review-rail"><Surface padding="lg" radius="xl"><p className="eyebrow">STATUS PREGLEDA</p><strong>{attempt.questions.filter((question) => question.grade?.reviewStatus === 'ASSISTANT_FINAL' || question.grade?.reviewStatus === 'AUTO_GRADED').length} / {attempt.questions.length} rešeno</strong><p className="muted">{attempt.events.length} signala iz pregledača služe samo kao kontekst za asistenta i nikada automatski ne menjaju broj poena.</p></Surface><Surface padding="lg" radius="xl"><p className="eyebrow">SIGNALI AKTIVNOSTI</p>{attempt.events.length ? <ol className="signal-timeline">{attempt.events.map((event) => <li key={event.id}><strong>{signalLabel(event.type)}</strong><small>{new Date(event.receivedAtServer).toLocaleString('sr-RS')}</small></li>)}</ol> : <p className="muted">Za ovaj pokušaj nema zabeleženih signala aktivnosti.</p>}</Surface></aside></div>
  </section>;
}

function QuestionReview({ question, onSaved }: { question: ReviewQuestion; onSaved: () => void }) {
  const isText = question.presentationSnapshotJson.type === 'SHORT_TEXT' || question.presentationSnapshotJson.type === 'LONG_TEXT';
  const [scoreValue, setScoreValue] = useState(String(question.grade?.assistantScore ?? question.grade?.aiSuggestedScore ?? ''));
  const [feedback, setFeedback] = useState(question.grade?.feedback ?? question.grade?.aiSuggestedFeedback ?? '');
  const [message, setMessage] = useState('');
  useEffect(() => { setScoreValue(String(question.grade?.assistantScore ?? question.grade?.aiSuggestedScore ?? '')); setFeedback(question.grade?.feedback ?? question.grade?.aiSuggestedFeedback ?? ''); }, [question.grade?.revision, question.grade?.assistantScore, question.grade?.aiSuggestedScore, question.grade?.feedback, question.grade?.aiSuggestedFeedback]);
  const save = useMutation({
    mutationFn: (action: { finalize?: boolean; acceptSuggestion?: boolean; rejectSuggestion?: boolean }) => api(`/api/v1/admin/grading/questions/${question.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...(!action.rejectSuggestion ? { score: Number(scoreValue), feedback } : {}),
        revision: question.grade?.revision ?? 1,
        ...action,
      }),
    }),
    onSuccess: () => { setMessage('Sačuvano'); onSaved(); },
    onError: (reason) => setMessage(err(reason)),
  });
  return <Surface padding="lg" radius="xl" className="review-question">
    <div className="review-question-head"><span>Pitanje {question.orderIndex + 1}</span><strong>{question.maxPoeni} poena</strong>{question.grade ? status(question.grade.reviewStatus) : null}</div>
    <h2>{question.presentationSnapshotJson.prompt}</h2>
    {question.presentationSnapshotJson.helperText ? <p className="muted">{question.presentationSnapshotJson.helperText}</p> : null}
    {isText ? <>
      <p className="student-response">{question.answer?.answerJson.text || 'Student nije predao odgovor.'}</p>
      <div className="review-fields"><label><FieldLabel>Poeni (0–{question.maxPoeni})</FieldLabel><Input type="number" min="0" max={question.maxPoeni} value={scoreValue} onChange={(event) => setScoreValue(event.target.value)} /></label><label><FieldLabel>Povratna informacija</FieldLabel><Textarea rows={3} value={feedback} onChange={(event) => setFeedback(event.target.value)} /></label></div>
      {question.grade?.reviewStatus === 'AI_SUGGESTION' ? <div className="ai-suggestion"><strong>AI predlog · {question.grade.aiSuggestedScore} / {question.maxPoeni}</strong><span>{question.grade.aiSuggestedFeedback || 'AI predlog nema dodatnu povratnu informaciju.'}</span><div className="flex gap-2"><Button size="sm" variant="ghost" loading={save.isPending} onClick={() => save.mutate({ rejectSuggestion: true })}>Odbaci</Button><Button size="sm" variant="secondary" loading={save.isPending} onClick={() => save.mutate({ acceptSuggestion: true })}>Prihvati kao radnu ocenu</Button></div></div> : null}
      <div className="form-actions"><span className="muted">{message}</span><Button variant="secondary" loading={save.isPending} onClick={() => save.mutate({})}>Sačuvaj radnu ocenu</Button><Button loading={save.isPending} onClick={() => save.mutate({ finalize: true })}>Zaključi ocenu</Button></div>
    </> : <><p className="student-response">Odgovor studenta: {question.answer?.answerJson.selectedOptionId || question.answer?.answerJson.selectedOptionIds?.join(', ') || 'Nema odgovora'}</p><p className="muted">Automatski ocenjeno prema nepromenljivom ključu sačuvanom u ovom pokušaju.</p></>}
  </Surface>;
}

export function ResultsPage() {
  const navigate = useNavigate();
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: () => api<Array<{ id: string; title: string; subject?: { code: string }; resultsPublishedAt?: string | null }>>('/api/v1/admin/sessions') });
  return <section className="cms-page"><PageHeader title="Rezultati" subtitle="Objava i izvoz" description="Rezultati ostaju skriveni dok ih izričito ne objavite za izabrani test." />{sessions.isLoading ? <LoadingState message="Učitavanje testova…" /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Test</th><th>Predmet</th><th>Objava</th></tr></thead><tbody>{sessions.data?.map((session) => <tr className="clickable-row" key={session.id} onClick={() => void navigate({ to: '/admin/results/$sessionId', params: { sessionId: session.id } })}><td>{session.title}</td><td>{session.subject?.code ?? '—'}</td><td>{session.resultsPublishedAt ? new Date(session.resultsPublishedAt).toLocaleString('sr-RS') : 'Nije objavljeno'}</td></tr>)}</tbody></table></div></Surface>}</section>;
}

export function SessionResultsPage({ sessionId }: { sessionId: string }) {
  const results = useQuery({ queryKey: ['results', sessionId], queryFn: () => api<Result[]>(`/api/v1/admin/results/${sessionId}`) });
  const queryClient = useQueryClient();
  const release = useMutation({ mutationFn: () => api(`/api/v1/admin/results/${sessionId}/release`, { method: 'POST', body: '{}' }), onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['results', sessionId] }) });
  return <section className="cms-page"><PageHeader title="Rezultati testa" subtitle="Evidencija ocena" description="Objavom završne ocene postaju dostupne studentima prema pravilima testa." actions={<div className="flex gap-2"><Button variant="secondary" onClick={() => window.open(`/api/v1/admin/results/${sessionId}/export.csv`, '_blank')}>Izvezi CSV</Button><Button loading={release.isPending} onClick={() => release.mutate()}>Objavi spremne rezultate</Button></div>} />{results.isLoading ? <LoadingState message="Učitavanje rezultata…" /> : results.isError ? <ErrorState error={results.error as Error} /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Indeks</th><th>Student</th><th>Pokušaj</th><th>Ocenjivanje</th><th>Poeni</th><th>Predato</th></tr></thead><tbody>{results.data?.map((item) => <tr key={item.id}><td>{item.student.indexDisplay}</td><td>{[item.student.firstName, item.student.lastName].filter(Boolean).join(' ')}</td><td>{statusLabel(item.status)}</td><td>{status(item.gradingStatus)}</td><td>{item.finalScore ?? score(item.questions)} / {max(item.questions)}</td><td>{item.submittedAt ? new Date(item.submittedAt).toLocaleString('sr-RS') : '—'}</td></tr>)}</tbody></table></div></Surface>}</section>;
}

export function AiImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [jsonl, setJsonl] = useState('');
  const [preview, setPreview] = useState<AiPreview>();
  const [result, setResult] = useState<AiImportResult>();
  const previewAction = useMutation({ mutationFn: () => api<AiPreview>('/api/v1/admin/grading/ai/preview', { method: 'POST', body: JSON.stringify({ jsonl }) }), onSuccess: (value) => { setPreview(value); setResult(undefined); } });
  const importAction = useMutation({ mutationFn: () => api<AiImportResult>('/api/v1/admin/grading/ai/import', { method: 'POST', body: JSON.stringify({ jsonl }) }), onSuccess: (value) => { setResult(value); void queryClient.invalidateQueries({ queryKey: ['grading'] }); } });
  const reset = () => { setPreview(undefined); setResult(undefined); };
  const close = () => { setJsonl(''); reset(); onClose(); };
  const canConfirm = Boolean(preview?.rows.length && preview.issues === 0 && preview.ready > 0);
  const footer = result ? <Button onClick={close}>Završeno</Button> : preview ? <><Button variant="secondary" onClick={() => setPreview(undefined)}>Izmeni JSONL</Button><Button disabled={!canConfirm} loading={importAction.isPending} onClick={() => importAction.mutate()}>Potvrdi {preview.ready} predloga</Button></> : <><Button variant="secondary" onClick={close}>Otkaži</Button><Button disabled={!jsonl.trim()} loading={previewAction.isPending} onClick={() => previewAction.mutate()}>Pregledaj predloge</Button></>;
  return <BaseModal isOpen={open} onClose={close} title="Uvoz AI predloga" subtitle="Prvo pregledajte podatke. Uvezeni zapisi ostaju samo predlozi dok asistent izričito ne zaključi ocenu." size="2xl" footer={footer}>
    <div className="editor ai-import-workflow">
      {!preview && !result ? <Textarea aria-label="JSONL sa AI predlozima" rows={12} value={jsonl} onChange={(event) => { setJsonl(event.target.value); reset(); }} placeholder={'{"schemaVersion":1,"attemptQuestionId":"…","suggestedScore":3,"suggestedFeedback":"…"}'} /> : null}
      {preview ? <><div className="import-summary"><strong>{preview.ready} spremno</strong><span>{preview.issues} problema</span><small>Potvrda ponovo proverava svaki zapis prema trenutnom stanju baze.</small></div><div className="table-wrap import-table"><table><thead><tr><th>Red</th><th>Status</th><th>Pitanje</th><th>Poeni</th><th>Poruka</th></tr></thead><tbody>{preview.rows.map((row) => <tr key={`${row.line}-${row.attemptQuestionId ?? row.status}`}><td>{row.line}</td><td><StatusBadge label={aiStatusLabel(row.status)} variant={row.status === 'READY' ? 'success' : 'warning'} /></td><td><div className="primary-cell"><strong>{row.attemptQuestionId ?? '—'}</strong><small>{row.prompt ?? ''}</small></div></td><td>{row.suggestedScore ?? '—'}{row.maxPoeni !== undefined ? ` / ${row.maxPoeni}` : ''}</td><td>{row.message}</td></tr>)}</tbody></table></div></> : null}
      {result ? <div className="import-result"><span className="success-mark">✓</span><h3>Uvezeno predloga: {result.imported}</h3><p className="muted">{result.failures.length ? `${result.failures.length} zapisa nije moglo da se primeni. Nije sačuvano delimično stanje transakcije.` : 'Predlozi su spremni za pregled asistenta; nijedna ocena nije automatski zaključena.'}</p>{result.failures.map((failure) => <p key={`${failure.line}-${failure.message}`} className="student-error">{failure.line ? `Red ${failure.line}: ` : ''}{failure.message}</p>)}</div> : null}
      <FormError message={previewAction.isError ? err(previewAction.error) : importAction.isError ? err(importAction.error) : ''} />
    </div>
  </BaseModal>;
}
