import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft, Button, Copy, EmptyState, ErrorState, InfoBanner, Input, LoadingState, PageHeader, StatusBadge, Surface } from '@tapizlabs/ui';
import { getSession } from '../features/session-management/api/session-api.js';
import { api } from '../shared/api/client.js';

type ResultRow = {
  id: string;
  status: string;
  gradingStatus: string;
  finalScore?: number | null;
  submittedAt?: string | null;
  student: { indexDisplay: string; firstName?: string | null; lastName?: string | null };
  questions: Array<{ maxPoints?: number; maxPoeni?: number; grade?: { finalScore?: number | null } | null }>;
};

const slug = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/đ/g, 'dj')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');
const label = (value: string) => ({
  GRADED: 'Ocenjeno',
  AUTO_GRADED: 'Automatski ocenjeno',
  NEEDS_REVIEW: 'Čeka pregled',
  NOT_READY: 'Nije spremno',
  SUBMITTED: 'Predato',
  AUTO_SUBMITTED: 'Automatski predato',
  IN_PROGRESS: 'U toku',
  INVALIDATED: 'Poništeno',
}[value] ?? value.replaceAll('_', ' '));
const variant = (value: string) => value === 'GRADED' || value === 'AUTO_GRADED' ? 'success' as const : value === 'NEEDS_REVIEW' ? 'warning' as const : 'default' as const;
const maxScore = (row: ResultRow) => row.questions.reduce((sum, question) => sum + Number(question.maxPoints ?? question.maxPoeni ?? 0), 0);
const fallbackScore = (row: ResultRow) => row.questions.reduce((sum, question) => sum + Number(question.grade?.finalScore ?? 0), 0);
const isGraded = (row: ResultRow) => row.gradingStatus === 'GRADED' || row.gradingStatus === 'AUTO_GRADED';

export function SessionResultsV2({ sessionId }: { sessionId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const session = useQuery({ queryKey: ['session', sessionId, 'results'], queryFn: () => getSession(sessionId) });
  const results = useQuery({ queryKey: ['results', sessionId], queryFn: () => api<ResultRow[]>(`/api/v1/admin/results/${sessionId}`) });
  const release = useMutation({
    mutationFn: () => api(`/api/v1/admin/results/${sessionId}/release`, { method: 'POST', body: '{}' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['results', sessionId] });
      void queryClient.invalidateQueries({ queryKey: ['session', sessionId, 'results'] });
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
  const filtered = useMemo(() => (results.data ?? []).filter((row) => `${row.student.indexDisplay} ${row.student.firstName ?? ''} ${row.student.lastName ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())), [results.data, search]);

  if (session.isLoading || results.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje rezultata…" /></section>;
  if (session.isError || !session.data) return <section className="cms-page"><ErrorState error={new Error('Test nije moguće učitati.')} /></section>;
  if (results.isError) return <section className="cms-page"><ErrorState error={results.error as Error} /></section>;

  const subjectCode = session.data.subject?.code ?? 'test';
  const publicPath = `/${subjectCode.toLowerCase()}/${slug(session.data.title)}/rezultati`;
  const publicUrl = typeof window === 'undefined' ? publicPath : `${window.location.origin}${publicPath}`;
  const published = Boolean(session.data.resultsPublishedAt);
  const releaseMode = session.data.resultReleaseMode ?? 'HIDDEN';
  const rows = results.data ?? [];
  const relevantRows = rows.filter((row) => row.status !== 'INVALIDATED');
  const graded = relevantRows.filter(isGraded).length;
  const readyForRelease = relevantRows.length > 0 && relevantRows.every((row) => row.status !== 'IN_PROGRESS' && isGraded(row)) && releaseMode !== 'HIDDEN';
  const releaseMessage = releaseMode === 'HIDDEN'
    ? 'Politika rezultata je podešena na „Skriveno“. Promenite je na „Samo poeni“ ili „Pun pregled“ u podešavanjima testa pre objavljivanja.'
    : relevantRows.length === 0
      ? 'Rezultati mogu da se objave tek kada postoji najmanje jedan važeći predat i ocenjen pokušaj.'
      : !readyForRelease
        ? `Završeno je ocenjivanje ${graded} od ${relevantRows.length} važećih pokušaja. Objavljivanje je dostupno kada svi aktivni pokušaji budu predati i ocenjeni.`
        : null;

  const copy = async () => {
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return <section className="cms-page">
    <Button variant="link" icon={<ArrowLeft size={16} />} onClick={() => void navigate({ to: '/admin/results' })}>Rezultati</Button>
    <PageHeader
      title={session.data.title}
      subtitle={`${subjectCode} · rezultati testa`}
      description="Pregledajte ocene, izvezite tabelu i objavite javnu stranicu sa rezultatima po broju indeksa. Tačni odgovori i interne rubrike se ne objavljuju."
      meta={<StatusBadge label={published ? 'Objavljeno studentima' : 'Nije objavljeno'} variant={published ? 'success' : 'pending'} />}
      actions={<div className="flex gap-2"><Button variant="secondary" onClick={() => window.open(`/api/v1/admin/results/${sessionId}/export.csv`, '_blank')}>Izvezi CSV</Button><Button loading={release.isPending} disabled={published || !readyForRelease} onClick={() => release.mutate()}>{published ? 'Rezultati su objavljeni' : 'Objavi rezultate'}</Button></div>}
    />

    {releaseMessage ? <InfoBanner title="Objavljivanje još nije spremno" description={releaseMessage} /> : null}
    {release.isError ? <InfoBanner title="Objavljivanje nije uspelo" description={(release.error as Error).message} /> : null}

    <div className="dossier-summary">
      <Surface padding="md" radius="lg"><small>Važeći pokušaji</small><strong>{relevantRows.length}</strong></Surface>
      <Surface padding="md" radius="lg"><small>Završeno ocenjivanje</small><strong>{graded}</strong></Surface>
      <Surface padding="md" radius="lg"><small>Objavljivanje</small><strong>{published ? new Date(session.data.resultsPublishedAt!).toLocaleString('sr-Latn-RS') : 'Čeka odluku asistenta'}</strong></Surface>
    </div>

    <Surface padding="lg" radius="xl" className="result-share-panel">
      <div><p className="eyebrow">JAVNI LINK</p><h2>{published ? 'Rezultati su dostupni studentima' : releaseMode === 'HIDDEN' ? 'Javna objava je isključena' : 'Link će proraditi nakon objave'}</h2><p>Na javnoj strani prikazuju se broj indeksa, poeni i procenat. Ime, prezime, odgovori, tačni odgovori i rubrike nisu deo javnog prikaza.</p></div>
      <div className="result-share-row"><Input readOnly value={publicUrl} aria-label="Javni link rezultata" /><Button variant="secondary" icon={<Copy size={16} />} disabled={!published} onClick={() => void copy()}>{copied ? 'Kopirano' : 'Kopiraj link'}</Button></div>
      {published ? <Button variant="link" onClick={() => window.open(publicPath, '_blank')}>Otvori javnu stranicu rezultata</Button> : null}
    </Surface>

    <Surface padding="md" radius="xl" className="directory-toolbar"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pretraži broj indeksa ili ime…" /></Surface>
    {!filtered.length ? <EmptyState title="Nema rezultata" description="Rezultati će se pojaviti kada studenti predaju test." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Broj indeksa</th><th>Student</th><th>Pokušaj</th><th>Ocenjivanje</th><th>Poeni</th><th>Predato</th></tr></thead><tbody>{filtered.map((row) => { const maximum = maxScore(row); const value = row.finalScore ?? fallbackScore(row); return <tr key={row.id}><td><strong>{row.student.indexDisplay}</strong></td><td>{[row.student.firstName, row.student.lastName].filter(Boolean).join(' ') || '—'}</td><td>{label(row.status)}</td><td><StatusBadge label={label(row.gradingStatus)} variant={variant(row.gradingStatus)} /></td><td>{value} / {maximum || '—'}</td><td>{row.submittedAt ? new Date(row.submittedAt).toLocaleString('sr-Latn-RS') : '—'}</td></tr>; })}</tbody></table></div></Surface>}
  </section>;
}
