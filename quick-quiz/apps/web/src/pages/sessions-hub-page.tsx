import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Button, Calendar, EmptyState, ErrorState, Input, LoadingState, PageHeader, Plus, StatusBadge } from '@tapizlabs/ui';
import { listSessions, type SessionRecord } from '../features/session-management/api/session-api.js';

type SubjectGroup = { id: string; code: string; name: string; sessions: SessionRecord[] };

const statusLabel = (value: string) => ({
  DRAFT: 'Radna verzija',
  SCHEDULED: 'Zakazano',
  OPEN: 'Otvoreno',
  CLOSED: 'Zatvoreno',
  ARCHIVED: 'Arhivirano',
}[value] ?? value);
const statusVariant = (value: string) => value === 'OPEN' ? 'success' as const : value === 'SCHEDULED' ? 'active' as const : value === 'CLOSED' || value === 'ARCHIVED' ? 'inactive' as const : 'pending' as const;
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('sr-Latn-RS') : '—';

export function SessionsHubPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const sessions = useQuery({ queryKey: ['sessions', 'hub'], queryFn: listSessions });

  const groups = useMemo<SubjectGroup[]>(() => {
    const term = search.trim().toLocaleLowerCase('sr-Latn-RS');
    const grouped = new Map<string, SubjectGroup>();
    for (const session of sessions.data ?? []) {
      if (!session.subject || !session.subjectId) continue;
      const text = `${session.subject.code} ${session.subject.name} ${session.title}`.toLocaleLowerCase('sr-Latn-RS');
      if (term && !text.includes(term)) continue;
      const group = grouped.get(session.subjectId) ?? { id: session.subjectId, code: session.subject.code, name: session.subject.name, sessions: [] };
      group.sessions.push(session);
      grouped.set(session.subjectId, group);
    }
    return [...grouped.values()]
      .map((group) => ({ ...group, sessions: group.sessions.sort((a, b) => new Date(b.opensAt).valueOf() - new Date(a.opensAt).valueOf()) }))
      .sort((a, b) => a.code.localeCompare(b.code, 'sr'));
  }, [search, sessions.data]);

  return <section className="cms-page">
    <PageHeader
      title="Testovi"
      subtitle="Termini i pristup"
      description="Testovi su grupisani po predmetu. Otvoren pristup je podrazumevan; studenti se sami evidentiraju kada započnu test."
      icon={<Calendar size={22} />}
      actions={<Button icon={<Plus size={16} />} onClick={() => void navigate({ to: '/admin/sessions/new' })}>Zakaži test</Button>}
    />
    <div className="directory-toolbar"><Input aria-label="Pretraga testova" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pretražite predmet ili naziv testa…" /></div>
    {sessions.isLoading ? <LoadingState message="Učitavanje testova…" /> : sessions.isError ? <ErrorState error={sessions.error instanceof Error ? sessions.error : new Error('Testove nije moguće učitati.')} /> : !groups.length ? <EmptyState title="Nema testova za prikaz" description={search ? 'Nijedan predmet ili test ne odgovara pretrazi.' : 'Kreirajte prvi test iz objavljene verzije šablona.'} action={!search ? <Button icon={<Plus size={16} />} onClick={() => void navigate({ to: '/admin/sessions/new' })}>Zakaži test</Button> : undefined} /> : <div className="hierarchy-tree">
      {groups.map((group) => <details className="hierarchy-subject" key={group.id} open>
        <summary>
          <span className="hierarchy-title"><strong>{group.code} · {group.name}</strong><small>{group.sessions.length} {group.sessions.length === 1 ? 'test' : 'testova'}</small></span>
          <span className="hierarchy-meta">{group.sessions.filter((session) => session.status === 'OPEN').length} otvoreno</span>
        </summary>
        <div className="hierarchy-list">
          {group.sessions.map((session) => <div className="hierarchy-leaf" key={session.id}>
            <span className="hierarchy-leaf-copy">
              <strong>{session.title}</strong>
              <small>{dateTime(session.opensAt)} → {dateTime(session.closesAt)} · {Math.round(session.attemptDurationSeconds / 60)} min · {session.rosterMode === 'SELECTED_STUDENTS' ? 'ograničen pristup' : 'otvoren pristup'}{session.passcodeEnabled ? ' · šifra uključena' : ''}</small>
            </span>
            <div className="hierarchy-actions">
              <StatusBadge label={statusLabel(session.status)} variant={statusVariant(session.status)} />
              <Button variant="link" size="xs" onClick={() => void navigate({ to: '/admin/sessions/$sessionId', params: { sessionId: session.id } })}>Detalji</Button>
              {session.status !== 'DRAFT' && session.status !== 'ARCHIVED' ? <Button variant="link" size="xs" onClick={() => void navigate({ to: '/admin/sessions/$sessionId/monitor', params: { sessionId: session.id } })}>Praćenje</Button> : null}
              <Button variant="link" size="xs" onClick={() => void navigate({ to: '/admin/results/$sessionId', params: { sessionId: session.id } })}>Rezultati</Button>
            </div>
          </div>)}
        </div>
      </details>)}
    </div>}
  </section>;
}
