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

const err = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.';
const score = (items: Array<{ maxPoeni: number; grade?: Grade | null }>) => items.reduce((sum, item) => sum + Number(item.grade?.finalScore ?? 0), 0);
const max = (items: Array<{ maxPoeni: number }>) => items.reduce((sum, item) => sum + item.maxPoeni, 0);
const status = (value: string) => <StatusBadge label={value.replaceAll('_', ' ')} variant={value === 'GRADED' || value === 'AUTO_GRADED' || value === 'ASSISTANT_FINAL' ? 'success' : value === 'NEEDS_REVIEW' || value === 'AI_SUGGESTION' ? 'warning' : 'info'} />;

export function GradingPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [aiImport, setAiImport] = useState(false);
  const queue = useQuery({ queryKey: ['grading', search], queryFn: () => api<QueueItem[]>(`/api/v1/admin/grading?search=${encodeURIComponent(search)}`) });
  return <section className="cms-page">
    <PageHeader title="Grading" subtitle="Review queue" description="Resolve submitted text responses without changing immutable exam snapshots." actions={<div className="flex gap-2"><Button variant="secondary" onClick={() => window.open('/api/v1/admin/grading/ai/export', '_blank')}>Export JSONL</Button><Button onClick={() => setAiImport(true)}>Import suggestions</Button></div>} />
    <div className="data-toolbar"><Input aria-label="Search review queue" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search index or student" /><span /></div>
    {queue.isLoading ? <LoadingState message="Učitavanje review queue…" /> : queue.isError ? <ErrorState error={queue.error as Error} /> : !queue.data?.length ? <EmptyState title="No submitted attempts" description="Submitted attempts that need review will appear here." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Student</th><th>Session</th><th>Submitted</th><th>Auto</th><th>Pregled ocenjivanja</th><th>Signals</th></tr></thead><tbody>{queue.data.map((item) => <tr key={item.id} className="clickable-row" onClick={() => void navigate({ to: '/admin/grading/$attemptId', params: { attemptId: item.id } })}><td><div className="primary-cell"><strong>{item.student.indexDisplay}</strong><small>{[item.student.firstName, item.student.lastName].filter(Boolean).join(' ')}</small></div></td><td>{item.session.subject.code} · {item.session.title}</td><td>{item.submittedAt ? new Date(item.submittedAt).toLocaleString() : '—'}</td><td>{score(item.questions)} / {max(item.questions)}</td><td>{status(item.gradingStatus)}</td><td>{item.events.length}</td></tr>)}</tbody></table></div></Surface>}
    <AiImportModal open={aiImport} onClose={() => setAiImport(false)} />
  </section>;
}

export function AttemptReviewPage({ attemptId }: { attemptId: string }) {
  const queryClient = useQueryClient();
  const review = useQuery({ queryKey: ['attempt-review', attemptId], queryFn: () => api<Review>(`/api/v1/admin/grading/${attemptId}`) });
  if (review.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje attempt review…" /></section>;
  if (review.isError || !review.data) return <section className="cms-page"><ErrorState error={review.error as Error ?? new Error('Attempt review could not be loaded.')} /></section>;
  const attempt = review.data;
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['attempt-review', attemptId] }); void queryClient.invalidateQueries({ queryKey: ['grading'] }); };
  return <section className="cms-page">
    <PageHeader title={`${attempt.student.indexDisplay} · review`} subtitle={`${attempt.session.subject.code} · ${attempt.session.title}`} description={`${attempt.status.replaceAll('_', ' ')} · ${score(attempt.questions)} of ${max(attempt.questions)} points`} meta={status(attempt.gradingStatus)} />
    <div className="review-layout"><main className="review-stream">{attempt.questions.map((question) => <QuestionReview key={question.id} question={question} onSaved={refresh} />)}</main><aside className="review-rail"><Surface padding="lg" radius="xl"><p className="eyebrow">REVIEW STATUS</p><strong>{attempt.questions.filter((question) => question.grade?.reviewStatus === 'ASSISTANT_FINAL' || question.grade?.reviewStatus === 'AUTO_GRADED').length} / {attempt.questions.length} resolved</strong><p className="muted">{attempt.events.length} browser signals are evidence only; they never alter scores automatically.</p></Surface><Surface padding="lg" radius="xl"><p className="eyebrow">ACTIVITY SIGNALS</p>{attempt.events.length ? <ol className="signal-timeline">{attempt.events.map((event) => <li key={event.id}><strong>{event.type.replaceAll('_', ' ')}</strong><small>{new Date(event.receivedAtServer).toLocaleString()}</small></li>)}</ol> : <p className="muted">Nema browser activity signals were recorded.</p>}</Surface></aside></div>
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
    onSuccess: () => { setMessage('Saved'); onSaved(); },
    onError: (reason) => setMessage(err(reason)),
  });
  return <Surface padding="lg" radius="xl" className="review-question">
    <div className="review-question-head"><span>Question {question.orderIndex + 1}</span><strong>{question.maxPoeni} points</strong>{question.grade ? status(question.grade.reviewStatus) : null}</div>
    <h2>{question.presentationSnapshotJson.prompt}</h2>
    {question.presentationSnapshotJson.helperText ? <p className="muted">{question.presentationSnapshotJson.helperText}</p> : null}
    {isText ? <>
      <p className="student-response">{question.answer?.answerJson.text || 'No response submitted.'}</p>
      <div className="review-fields"><label><FieldLabel>Score (0–{question.maxPoeni})</FieldLabel><Input type="number" min="0" max={question.maxPoeni} value={scoreValue} onChange={(event) => setScoreValue(event.target.value)} /></label><label><FieldLabel>Feedback</FieldLabel><Textarea rows={3} value={feedback} onChange={(event) => setFeedback(event.target.value)} /></label></div>
      {question.grade?.reviewStatus === 'AI_SUGGESTION' ? <div className="ai-suggestion"><strong>AI suggestion · {question.grade.aiSuggestedScore} / {question.maxPoeni}</strong><span>{question.grade.aiSuggestedFeedback || 'No suggested feedback supplied.'}</span><div className="flex gap-2"><Button size="sm" variant="ghost" loading={save.isPending} onClick={() => save.mutate({ rejectSuggestion: true })}>Reject</Button><Button size="sm" variant="secondary" loading={save.isPending} onClick={() => save.mutate({ acceptSuggestion: true })}>Accept as draft</Button></div></div> : null}
      <div className="form-actions"><span className="muted">{message}</span><Button variant="secondary" loading={save.isPending} onClick={() => save.mutate({})}>Sačuvaj radnu verziju</Button><Button loading={save.isPending} onClick={() => save.mutate({ finalize: true })}>Finalize grade</Button></div>
    </> : <><p className="student-response">Student response: {question.answer?.answerJson.selectedOptionId || question.answer?.answerJson.selectedOptionIds?.join(', ') || 'No response'}</p><p className="muted">Automatically scored from this attempt’s immutable grading snapshot.</p></>}
  </Surface>;
}

export function ResultsPage() {
  const navigate = useNavigate();
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: () => api<Array<{ id: string; title: string; subject?: { code: string }; resultsPublishedAt?: string | null }>>('/api/v1/admin/sessions') });
  return <section className="cms-page"><PageHeader title="Results" subtitle="Release and export" description="Results remain protected until explicitly released for a sitting." />{sessions.isLoading ? <LoadingState message="Učitavanje sessions…" /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Session</th><th>Subject</th><th>Released</th></tr></thead><tbody>{sessions.data?.map((session) => <tr className="clickable-row" key={session.id} onClick={() => void navigate({ to: '/admin/results/$sessionId', params: { sessionId: session.id } })}><td>{session.title}</td><td>{session.subject?.code ?? '—'}</td><td>{session.resultsPublishedAt ? new Date(session.resultsPublishedAt).toLocaleString() : 'Not released'}</td></tr>)}</tbody></table></div></Surface>}</section>;
}

export function SessionResultsPage({ sessionId }: { sessionId: string }) {
  const results = useQuery({ queryKey: ['results', sessionId], queryFn: () => api<Result[]>(`/api/v1/admin/results/${sessionId}`) });
  const queryClient = useQueryClient();
  const release = useMutation({ mutationFn: () => api(`/api/v1/admin/results/${sessionId}/release`, { method: 'POST', body: '{}' }), onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['results', sessionId] }) });
  return <section className="cms-page"><PageHeader title="Session results" subtitle="Academic record" description="Release makes final grades available to authenticated students." actions={<div className="flex gap-2"><Button variant="secondary" onClick={() => window.open(`/api/v1/admin/results/${sessionId}/export.csv`, '_blank')}>Export CSV</Button><Button loading={release.isPending} onClick={() => release.mutate()}>Release eligible results</Button></div>} />{results.isLoading ? <LoadingState message="Učitavanje results…" /> : results.isError ? <ErrorState error={results.error as Error} /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Indeks</th><th>Student</th><th>Attempt</th><th>Grading</th><th>Score</th><th>Submitted</th></tr></thead><tbody>{results.data?.map((item) => <tr key={item.id}><td>{item.student.indexDisplay}</td><td>{[item.student.firstName, item.student.lastName].filter(Boolean).join(' ')}</td><td>{item.status}</td><td>{status(item.gradingStatus)}</td><td>{item.finalScore ?? score(item.questions)} / {max(item.questions)}</td><td>{item.submittedAt ? new Date(item.submittedAt).toLocaleString() : '—'}</td></tr>)}</tbody></table></div></Surface>}</section>;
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
  const footer = result ? <Button onClick={close}>Završeno</Button> : preview ? <><Button variant="secondary" onClick={() => setPreview(undefined)}>Edit JSONL</Button><Button disabled={!canConfirm} loading={importAction.isPending} onClick={() => importAction.mutate()}>Confirm {preview.ready} suggestions</Button></> : <><Button variant="secondary" onClick={close}>Close</Button><Button disabled={!jsonl.trim()} loading={previewAction.isPending} onClick={() => previewAction.mutate()}>Preview suggestions</Button></>;
  return <BaseModal isOpen={open} onClose={close} title="Import AI suggestions" subtitle="Preview first. Imported records remain suggestions until an assistant explicitly finalizes the grade." size="2xl" footer={footer}>
    <div className="editor ai-import-workflow">
      {!preview && !result ? <Textarea aria-label="AI suggestion JSONL" rows={12} value={jsonl} onChange={(event) => { setJsonl(event.target.value); reset(); }} placeholder={'{"schemaVerzija":1,"attemptQuestionId":"…","suggestedScore":3,"suggestedFeedback":"…"}'} /> : null}
      {preview ? <><div className="import-summary"><strong>{preview.ready} ready</strong><span>{preview.issues} issues</span><small>Confirmation revalidates every record against current database state.</small></div><div className="table-wrap import-table"><table><thead><tr><th>Line</th><th>Status</th><th>Question</th><th>Score</th><th>Message</th></tr></thead><tbody>{preview.rows.map((row) => <tr key={`${row.line}-${row.attemptQuestionId ?? row.status}`}><td>{row.line}</td><td><StatusBadge label={row.status.replaceAll('_', ' ')} variant={row.status === 'READY' ? 'success' : 'warning'} /></td><td><div className="primary-cell"><strong>{row.attemptQuestionId ?? '—'}</strong><small>{row.prompt ?? ''}</small></div></td><td>{row.suggestedScore ?? '—'}{row.maxPoeni !== undefined ? ` / ${row.maxPoeni}` : ''}</td><td>{row.message}</td></tr>)}</tbody></table></div></> : null}
      {result ? <div className="import-result"><span className="success-mark">✓</span><h3>{result.imported} suggestions imported</h3><p className="muted">{result.failures.length ? `${result.failures.length} records could not be applied. No partial transaction was kept.` : 'Suggestions are now ready for assistant review; none were finalized automatically.'}</p>{result.failures.map((failure) => <p key={`${failure.line}-${failure.message}`} className="student-error">{failure.line ? `Line ${failure.line}: ` : ''}{failure.message}</p>)}</div> : null}
      <FormError message={previewAction.isError ? err(previewAction.error) : importAction.isError ? err(importAction.error) : ''} />
    </div>
  </BaseModal>;
}
