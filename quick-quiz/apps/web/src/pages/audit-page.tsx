import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, EmptyState, ErrorState, Input, LoadingState, PageHeader, Shield, StatusBadge, Surface } from '@tapizlabs/ui';
import { api } from '../shared/api/client.js';

type AuditItem = {
  id: string;
  createdAt: string;
  actor: { id: string; email: string; displayName: string } | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata: unknown;
};
type AuditResponse = { items: AuditItem[]; nextCursor: string | null };

const actionLabels: Record<string, string> = {
  ADMIN_LOGIN: 'Prijava administratora',
  ADMIN_LOGOUT: 'Odjava administratora',
  SUBJECT_CREATED: 'Kreiran predmet',
  SUBJECT_UPDATED: 'Izmenjen predmet',
  SUBJECT_ARCHIVED: 'Arhiviran predmet',
  STUDENT_CREATED: 'Kreiran student',
  STUDENT_UPDATED: 'Izmenjen student',
  STUDENT_SELF_REGISTERED: 'Student se sam evidentirao',
  ENROLLMENT_CREATED: 'Student dodat na predmet',
  ENROLLMENT_AUTO_CREATED: 'Automatski upis na predmet',
  ENROLLMENT_REMOVED: 'Student uklonjen sa predmeta',
  QUESTION_CREATED: 'Kreirano pitanje',
  QUESTION_REVISION_CREATED: 'Kreirana revizija pitanja',
  QUESTION_PUBLISHED: 'Objavljeno pitanje',
  QUESTION_ARCHIVED: 'Arhivirano pitanje',
  TEMPLATE_PUBLISHED: 'Objavljen šablon',
  TEMPLATE_ARCHIVED: 'Arhiviran šablon',
  SESSION_CREATED: 'Kreiran test',
  SESSION_UPDATED: 'Izmenjen test',
  SESSION_SCHEDULED: 'Zakazan test',
  SESSION_ARCHIVED: 'Arhiviran test',
  PASSCODE_ROTATED: 'Promenjena šifra testa',
  GRADE_FINALIZED: 'Zaključena ocena',
  AI_SUGGESTIONS_IMPORTED: 'Uvezeni AI predlozi',
  RESULTS_RELEASED: 'Objavljeni rezultati',
};
const entityLabels: Record<string, string> = {
  Subject: 'Predmet', Student: 'Student', Enrollment: 'Upis', Question: 'Pitanje', QuestionRevision: 'Revizija pitanja', ExamTemplate: 'Šablon', ExamSession: 'Test', Attempt: 'Pokušaj', Grade: 'Ocena', Result: 'Rezultat', Admin: 'Administrator',
};
const actionLabel = (value: string) => actionLabels[value] ?? value.replaceAll('_', ' ').toLocaleLowerCase('sr-Latn-RS').replace(/^./, (letter) => letter.toUpperCase());
const entityLabel = (value: string) => entityLabels[value] ?? value;
const metadataText = (value: unknown) => {
  if (!value || typeof value !== 'object') return '—';
  const entries = Object.entries(value as Record<string, unknown>);
  if (!entries.length) return '—';
  return entries.map(([key, item]) => `${key}: ${typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean' ? String(item) : '…'}`).join(' · ');
};

export function AuditPage() {
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [cursorStack, setCursorStack] = useState<Array<string | undefined>>([undefined]);
  const cursor = cursorStack[cursorStack.length - 1];
  const resetPage = () => setCursorStack([undefined]);
  const query = useQuery({
    queryKey: ['audit', search, action, entityType, cursor],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '40' });
      if (search.trim()) params.set('search', search.trim());
      if (action.trim()) params.set('action', action.trim());
      if (entityType.trim()) params.set('entityType', entityType.trim());
      if (cursor) params.set('cursor', cursor);
      return api<AuditResponse>(`/api/v1/admin/audit?${params.toString()}`);
    },
  });

  return (
    <section className="cms-page">
      <PageHeader title="Dnevnik aktivnosti" subtitle="Evidencija administrativnih radnji" description="Pregledajte izmene, zakazivanja, ocenjivanje i objavljivanje rezultata bez izlaganja pristupnih podataka." icon={<Shield size={22} />} />
      <div className="audit-toolbar">
        <Input aria-label="Pretraga dnevnika aktivnosti" value={search} onChange={(event) => { setSearch(event.target.value); resetPage(); }} placeholder="Pretražite radnju ili ID zapisa" />
        <Input aria-label="Filter po radnji" value={action} onChange={(event) => { setAction(event.target.value); resetPage(); }} placeholder="Radnja, npr. RESULTS_RELEASED" />
        <Input aria-label="Filter po tipu zapisa" value={entityType} onChange={(event) => { setEntityType(event.target.value); resetPage(); }} placeholder="Tip zapisa" />
      </div>
      {query.isLoading ? <LoadingState message="Učitavanje dnevnika aktivnosti…" /> : query.isError ? <ErrorState error={query.error as Error} /> : !query.data?.items.length ? <EmptyState title="Nema događaja" description="Radnje koje odgovaraju izabranim filterima pojaviće se ovde." /> : (
        <Surface padding="none" radius="xl" className="table-surface audit-surface">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Vreme</th><th>Izvršilac</th><th>Radnja</th><th>Zapis</th><th>Detalji</th></tr></thead>
              <tbody>{query.data.items.map((item) => <tr key={item.id}>
                <td className="audit-time">{new Date(item.createdAt).toLocaleString('sr-RS')}</td>
                <td><div className="primary-cell"><strong>{item.actor?.displayName ?? 'Sistem'}</strong><small>{item.actor?.email ?? 'Automatska radnja'}</small></div></td>
                <td><StatusBadge label={actionLabel(item.action)} variant="info" /></td>
                <td><div className="primary-cell"><strong>{entityLabel(item.entityType)}</strong><small>{item.entityId}</small></div></td>
                <td className="audit-metadata" title={metadataText(item.metadata)}>{metadataText(item.metadata)}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="audit-pager">
            <span>{cursorStack.length === 1 ? 'Najnoviji događaji' : `Strana ${cursorStack.length}`}</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={cursorStack.length === 1} onClick={() => setCursorStack((value) => value.slice(0, -1))}>Prethodna</Button>
              <Button variant="secondary" size="sm" disabled={!query.data.nextCursor} onClick={() => query.data?.nextCursor && setCursorStack((value) => [...value, query.data!.nextCursor!])}>Sledeća</Button>
            </div>
          </div>
        </Surface>
      )}
    </section>
  );
}
