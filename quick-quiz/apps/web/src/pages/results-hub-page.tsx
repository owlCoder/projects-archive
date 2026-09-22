import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Button, EmptyState, ErrorState, Input, LoadingState, PageHeader, StatusBadge } from '@tapizlabs/ui';
import { listSessions, type SessionRecord } from '../features/session-management/api/session-api.js';

type SubjectGroup = {
  id: string;
  code: string;
  name: string;
  sessions: SessionRecord[];
};

const statusLabel = (value: string) => ({
  DRAFT: 'Radna verzija',
  SCHEDULED: 'Zakazano',
  OPEN: 'Otvoreno',
  CLOSED: 'Zatvoreno',
  ARCHIVED: 'Arhivirano',
}[value] ?? value);
const statusVariant = (value: string) => value === 'OPEN' ? 'success' as const : value === 'SCHEDULED' ? 'active' as const : value === 'CLOSED' || value === 'ARCHIVED' ? 'inactive' as const : 'pending' as const;
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('sr-Latn-RS') : '—';

export function ResultsHubPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const sessions = useQuery({ queryKey: ['sessions', 'results-hub'], queryFn: listSessions });

  const groups = useMemo<SubjectGroup[]>(() => {
    const term = search.trim().toLocaleLowerCase('sr-Latn-RS');
    const bySubject = new Map<string, SubjectGroup>();
    for (const session of sessions.data ?? []) {
      if (!session.subject || !session.subjectId) continue;
      const searchable = `${session.subject.code} ${session.subject.name} ${session.title}`.toLocaleLowerCase('sr-Latn-RS');
      if (term && !searchable.includes(term)) continue;
      const group = bySubject.get(session.subjectId) ?? { id: session.subjectId, code: session.subject.code, name: session.subject.name, sessions: [] };
      group.sessions.push(session);
      bySubject.set(session.subjectId, group);
    }
    return [...bySubject.values()]
      .map((group) => ({ ...group, sessions: group.sessions.sort((a, b) => new Date(b.opensAt).valueOf() - new Date(a.opensAt).valueOf()) }))
      .sort((a, b) => a.code.localeCompare(b.code, 'sr'));
  }, [search, sessions.data]);

  return <section className="cms-page">
    <PageHeader title="Rezultati" subtitle="Predmeti i testovi" description="Rezultati su grupisani po predmetu i testu. Otvorite test da biste pregledali ocene, izvezli CSV ili objavili javnu stranicu rezultata." />
    <div className="directory-toolbar"><Input aria-label="Pretraga rezultata" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pretražite predmet ili naziv testa…" /></div>
    {sessions.isLoading ? <LoadingState message="Učitavanje rezultata…" /> : sessions.isError ? <ErrorState error={sessions.error instanceof Error ? sessions.error : new Error('Rezultate nije moguće učitati.')} /> : !groups.length ? <EmptyState title="Nema testova za prikaz" description={search ? 'Nijedan predmet ili test ne odgovara pretrazi.' : 'Rezultati će se pojaviti kada kreirate test.'} /> : <div className="hierarchy-tree">
      {groups.map((group) => <details className="hierarchy-subject" key={group.id} open>
        <summary>
          <span className="hierarchy-title"><strong>{group.code} · {group.name}</strong><small>{group.sessions.length} {group.sessions.length === 1 ? 'test' : 'testova'}</small></span>
          <span className="hierarchy-meta">{group.sessions.filter((session) => session.resultsPublishedAt).length} objavljeno</span>
        </summary>
        <div className="hierarchy-list">
          {group.sessions.map((session) => <div className="hierarchy-leaf" key={session.id}>
            <span className="hierarchy-leaf-copy"><strong>{session.title}</strong><small>{dateTime(session.opensAt)} · {Math.round(session.attemptDurationSeconds / 60)} min</small></span>
            <div className="hierarchy-actions">
              <StatusBadge label={statusLabel(session.status)} variant={statusVariant(session.status)} />
              <StatusBadge label={session.resultsPublishedAt ? 'Rezultati objavljeni' : 'Rezultati nisu objavljeni'} variant={session.resultsPublishedAt ? 'success' : 'default'} />
              <Button variant="link" size="xs" onClick={() => void navigate({ to: '/admin/results/$sessionId', params: { sessionId: session.id } })}>Otvori rezultate</Button>
            </div>
          </div>)}
        </div>
      </details>)}
    </div>}
  </section>;
}
