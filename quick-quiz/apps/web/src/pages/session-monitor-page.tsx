import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Button, EmptyState, ErrorState, Input, LoadingState, PageHeader, StatusBadge, Surface } from '@tapizlabs/ui';
import { api } from '../shared/api/client.js';

type Monitor = { session: { title: string; status: string; subject: { code: string; name: string } }; summary: { eligible: number; started: number; active: number; submitted: number; expired: number; signals: number }; students: Array<{ studentId: string; indexDisplay: string; firstName?: string | null; lastName?: string | null; attemptId?: string | null; attemptStatus?: string | null; startedAt?: string | null; submittedAt?: string | null; lastHeartbeatAt?: string | null; heartbeat: 'RECENT' | 'STALE' | 'UNKNOWN'; signalCount: number }> };

const labels: Record<string, string> = {
  RECENT: 'Skora aktivnost', STALE: 'Nema skore aktivnosti', UNKNOWN: 'Nema podataka',
  IN_PROGRESS: 'U toku', SUBMITTED: 'Predato', AUTO_SUBMITTED: 'Automatski predato', GRADED: 'Ocenjeno', INVALIDATED: 'Poništeno',
};
const badge = (value: string) => <StatusBadge label={labels[value] ?? value.replaceAll('_', ' ')} variant={value === 'RECENT' ? 'success' : value === 'STALE' ? 'warning' : value === 'IN_PROGRESS' ? 'info' : value === 'INVALIDATED' ? 'inactive' : 'default'} />;

export function SessionMonitorPage({ sessionId }: { sessionId: string }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const monitor = useQuery({ queryKey: ['session-monitor', sessionId], queryFn: () => api<Monitor>(`/api/v1/admin/sessions/${sessionId}/monitor`), refetchInterval: 15_000 });
  const students = useMemo(() => (monitor.data?.students ?? []).filter((student) => `${student.indexDisplay} ${student.firstName ?? ''} ${student.lastName ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())), [monitor.data, search]);
  if (monitor.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje praćenja uživo…" /></section>;
  if (monitor.isError) return <section className="cms-page"><ErrorState error={monitor.error as Error} /></section>;
  if (!monitor.data) return <section className="cms-page"><EmptyState title="Test nije pronađen" description="Traženi termin nije dostupan." /></section>;
  const { session, summary } = monitor.data;
  return <section className="cms-page">
    <PageHeader title="Praćenje uživo" subtitle={`${session.subject.code} · ${session.title}`} description="Operativni podaci se osvežavaju približno na 15 sekundi. Signali pregledača služe samo kao informacija za asistenta, ne kao dokaz nedozvoljenog ponašanja." actions={<Button variant="secondary" onClick={() => void navigate({ to: '/admin/sessions/$sessionId', params: { sessionId } })}>Nazad na test</Button>} />
    <div className="monitor-summary" aria-label="Sažetak praćenja"><span><strong>{summary.eligible}</strong> evidentirano</span><span><strong>{summary.started}</strong> započelo</span><span><strong>{summary.active}</strong> radi</span><span><strong>{summary.submitted}</strong> predalo</span><span><strong>{summary.expired}</strong> isteklo</span><span><strong>{summary.signals}</strong> signala</span></div>
    <Surface padding="md" radius="xl" className="directory-toolbar"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pretraži indeks ili ime…" /></Surface>
    {!students.length ? <EmptyState title="Još nema aktivnosti" description="Kod otvorenog pristupa student će se pojaviti ovde čim započne test." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Student</th><th>Pokušaj</th><th>Aktivnost</th><th>Poslednji signal veze</th><th>Signali</th></tr></thead><tbody>{students.map((student) => <tr key={student.studentId}><td><div className="primary-cell"><strong>{student.indexDisplay}</strong><small>{[student.firstName, student.lastName].filter(Boolean).join(' ') || '—'}</small></div></td><td>{student.attemptStatus ? badge(student.attemptStatus) : 'Nije započeto'}</td><td>{badge(student.heartbeat)}</td><td>{student.lastHeartbeatAt ? new Date(student.lastHeartbeatAt).toLocaleTimeString('sr-Latn-RS') : '—'}</td><td>{student.signalCount}{student.attemptId ? <Button size="sm" variant="link" onClick={() => void navigate({ to: '/admin/grading/$attemptId', params: { attemptId: student.attemptId! } })}>Otvori pokušaj</Button> : null}</td></tr>)}</tbody></table></div></Surface>}
  </section>;
}
