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
      <PageHeader title="Audit log" subtitle="Traceable academic operations" description="Review sensitive authoring, scheduling, grading and result-release actions without exposing credentials or access tokens." icon={<Shield size={22} />} />
      <div className="audit-toolbar">
        <Input aria-label="Search audit log" value={search} onChange={(event) => { setSearch(event.target.value); resetPage(); }} placeholder="Search action or entity ID" />
        <Input aria-label="Filter audit action" value={action} onChange={(event) => { setAction(event.target.value); resetPage(); }} placeholder="Action, e.g. RESULTS_RELEASED" />
        <Input aria-label="Filter entity type" value={entityType} onChange={(event) => { setEntityType(event.target.value); resetPage(); }} placeholder="Entity type" />
      </div>
      {query.isLoading ? <LoadingState message="Loading audit history…" /> : query.isError ? <ErrorState error={query.error as Error} /> : !query.data?.items.length ? <EmptyState title="No audit events" description="Actions matching these filters will appear here." /> : (
        <Surface padding="none" radius="xl" className="table-surface audit-surface">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
              <tbody>{query.data.items.map((item) => <tr key={item.id}>
                <td className="audit-time">{new Date(item.createdAt).toLocaleString()}</td>
                <td><div className="primary-cell"><strong>{item.actor?.displayName ?? 'System'}</strong><small>{item.actor?.email ?? 'Automated operation'}</small></div></td>
                <td><StatusBadge label={item.action.replaceAll('_', ' ')} variant="info" /></td>
                <td><div className="primary-cell"><strong>{item.entityType}</strong><small>{item.entityId}</small></div></td>
                <td className="audit-metadata" title={metadataText(item.metadata)}>{metadataText(item.metadata)}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="audit-pager">
            <span>{cursorStack.length === 1 ? 'Latest events' : `Page ${cursorStack.length}`}</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={cursorStack.length === 1} onClick={() => setCursorStack((value) => value.slice(0, -1))}>Previous</Button>
              <Button variant="secondary" size="sm" disabled={!query.data.nextCursor} onClick={() => query.data?.nextCursor && setCursorStack((value) => [...value, query.data!.nextCursor!])}>Next</Button>
            </div>
          </div>
        </Surface>
      )}
    </section>
  );
}
