import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, ErrorState, Input, LoadingState, StatusBadge, Surface } from '@tapizlabs/ui';
import { api } from '../shared/api/client.js';

type PublicResults = {
  subject: { code: string; name: string };
  session: { id: string; title: string; slug: string; publishedAt: string | null };
  rows: Array<{ studentIndex: string; attemptStatus: string; gradingStatus: string; score: number | null; maxScore: number; percentage: number | null; submittedAt: string | null }>;
};
const statusLabel = (value: string) => ({ GRADED: 'Ocenjeno', AUTO_GRADED: 'Automatski ocenjeno', NEEDS_REVIEW: 'Čeka pregled', SUBMITTED: 'Predato', AUTO_SUBMITTED: 'Automatski predato' }[value] ?? value);

export function PublicResultsPage({ subjectCode, sessionSlug }: { subjectCode: string; sessionSlug: string }) {
  const [search, setSearch] = useState('');
  const results = useQuery({ queryKey: ['public-results', subjectCode, sessionSlug], queryFn: () => api<PublicResults>(`/api/v1/public/results/${encodeURIComponent(subjectCode)}/${encodeURIComponent(sessionSlug)}`), retry: false });
  const rows = useMemo(() => (results.data?.rows ?? []).filter((row) => row.studentIndex.toLowerCase().includes(search.trim().toLowerCase())), [results.data, search]);
  if (results.isLoading) return <main className="public-results-shell"><LoadingState message="Učitavanje rezultata…" /></main>;
  if (results.isError || !results.data) return <main className="public-results-shell"><Surface padding="lg" radius="xl"><ErrorState error={new Error('Rezultati nisu pronađeni ili još nisu objavljeni.')} /></Surface></main>;
  return <main className="public-results-shell"><header className="public-results-header"><p className="eyebrow">OBJAVLJENI REZULTATI</p><h1>{results.data.session.title}</h1><p>{results.data.subject.code} · {results.data.subject.name}</p>{results.data.session.publishedAt ? <small>Objavljeno {new Date(results.data.session.publishedAt).toLocaleString('sr-Latn-RS')}</small> : null}</header><Surface padding="md" radius="xl" className="public-results-search"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pronađi svoj broj indeksa…" /></Surface>{!rows.length ? <EmptyState title="Nema rezultata" description="Nema rezultata koji odgovaraju unetom broju indeksa." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Broj indeksa</th><th>Status</th><th>Poeni</th><th>Procenat</th></tr></thead><tbody>{rows.map((row) => <tr key={row.studentIndex}><td><strong>{row.studentIndex}</strong></td><td><StatusBadge label={statusLabel(row.gradingStatus)} variant={row.score === null ? 'warning' : 'success'} /></td><td>{row.score === null ? '—' : `${row.score} / ${row.maxScore}`}</td><td>{row.percentage === null ? '—' : `${row.percentage.toFixed(1)}%`}</td></tr>)}</tbody></table></div></Surface>}<footer className="public-results-footer">Quick Quiz · prikaz rezultata ne sadrži tačne odgovore, rubrike ni interne podatke o ocenjivanju.</footer></main>;
}
