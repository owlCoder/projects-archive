import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge, Surface } from '@tapizlabs/ui';
import { api } from '../shared/api/client.js';

type Monitor = { session: { title: string; status: string; subject: { code: string; name: string } }; summary: { eligible: number; started: number; active: number; submitted: number; expired: number; signals: number }; students: Array<{ studentId: string; indexDisplay: string; firstName?: string | null; lastName?: string | null; attemptId?: string | null; attemptStatus?: string | null; startedAt?: string | null; submittedAt?: string | null; lastHeartbeatAt?: string | null; heartbeat: 'RECENT' | 'STALE' | 'UNKNOWN'; signalCount: number }> };

const badge = (value: string) => <StatusBadge label={value.replaceAll('_', ' ')} variant={value === 'RECENT' ? 'success' : value === 'STALE' ? 'warning' : value === 'IN_PROGRESS' ? 'info' : 'default'} />;

export function SessionMonitorPage({ sessionId }: { sessionId: string }) {
  const navigate = useNavigate();
  const monitor = useQuery({ queryKey: ['session-monitor', sessionId], queryFn: () => api<Monitor>(`/api/v1/admin/sessions/${sessionId}/monitor`), refetchInterval: 7_500 });
  if (monitor.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje live session monitor…" /></section>;
  if (monitor.isError) return <section className="cms-page"><ErrorState error={monitor.error as Error} /></section>;
  if (!monitor.data) return <section className="cms-page"><EmptyState title="Session not found" description="The requested sitting is unavailable." /></section>;
  const { session, summary, students } = monitor.data;
  return <section className="cms-page">
    <PageHeader title="Praćenje uživo" subtitle={`${session.subject.code} · ${session.title}`} description="Operativni signali se osvežavaju na nekoliko sekundi. Signali pregledača su samo indikator, ne dokaz nedozvoljenog ponašanja." actions={<Button variant="secondary" onClick={() => void navigate({ to: '/admin/sessions/$sessionId', params: { sessionId } })}>Nazad na test</Button>} />
    <div className="monitor-summary" aria-label="Session monitor summary"><span><strong>{summary.eligible}</strong> eligible</span><span><strong>{summary.started}</strong> started</span><span><strong>{summary.active}</strong> active</span><span><strong>{summary.submitted}</strong> submitted</span><span><strong>{summary.expired}</strong> expired</span><span><strong>{summary.signals}</strong> signals</span></div>
    {!students.length ? <EmptyState title="Nema studenata sa pravom pristupa" description="Add a roster before the session opens." /> : <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Student</th><th>Attempt</th><th>Heartbeat</th><th>Last activity</th><th>Signals</th></tr></thead><tbody>{students.map((student) => <tr key={student.studentId}><td><div className="primary-cell"><strong>{student.indexDisplay}</strong><small>{[student.firstName, student.lastName].filter(Boolean).join(' ') || '—'}</small></div></td><td>{student.attemptStatus ? badge(student.attemptStatus) : 'Nije započeto'}</td><td>{badge(student.heartbeat)}</td><td>{student.lastHeartbeatAt ? new Date(student.lastHeartbeatAt).toLocaleTimeString() : '—'}</td><td>{student.signalCount}{student.attemptId ? <Button size="sm" variant="link" onClick={() => void navigate({ to: '/admin/grading/$attemptId', params: { attemptId: student.attemptId! } })}>Pregled ocenjivanja</Button> : null}</td></tr>)}</tbody></table></div></Surface>}
  </section>;
}
