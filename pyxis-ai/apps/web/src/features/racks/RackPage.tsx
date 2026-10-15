import { useState } from 'react';
import { useParams } from 'react-router';
import type { AssetPlacementContract, RackLayoutDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { usePermissions } from '../../shared/auth/usePermissions';
import { Permissions } from '../../shared/auth/permissions';
import { toUtcIso } from '../../shared/forms/values';
import { ActionButton } from '../../shared/ui/ActionButton';
import { Capacity } from '../../shared/ui/Capacity';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Crumbs, Header, Loading, Tag } from '../../shared/ui/Layout';
import { PlacementsPanel } from './PlacementsPanel';
import { RackDetailsPanel } from './RackDetailsPanel';
import { RackUGrid } from './RackUGrid';
import { ReservationsPanel } from './ReservationsPanel';
import { SuggestionsPanel } from './SuggestionsPanel';

export function RackPage() {
  const { id } = useParams();
  const [at, setAt] = useState('');
  const query = useApi<RackLayoutDto>(
    id ? `/racks/${id}/layout${at ? `?atUtc=${encodeURIComponent(toUtcIso(at))}` : ''}` : undefined,
  );
  const layout = query.data;
  const catalog = useApi<AssetPlacementContract[]>('/assets/placement-catalog');
  const permissions = usePermissions();
  const canManage = permissions.includes(Permissions.infrastructureManage);
  const command = useCommand();
  if (query.error)
    return (
      <ErrorNotice
        error={query.error}
        retry={() => {
          void query.refetch();
        }}
      />
    );
  if (!layout) return <Loading />;
  const rack = layout.rack;
  return (
    <>
      <Crumbs items={[{ label: 'Zona', to: `/zones/${rack.zoneId}` }]} />
      <Header
        eyebrow={`${rack.code} · ${rack.heightU}U · ${rack.weightLimitKg ?? 'Bez limita'} kg`}
        title={rack.name}
      >
        <Tag>{rack.isActive ? 'Active' : 'Inactive'}</Tag>
      </Header>
      <p className="code">Rack ID: {rack.id}</p>
      <Capacity data={layout.capacity} />
      <div className="actions">
        <label>
          Prikaz u trenutku (UTC)
          <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
        </label>
        <button type="button" onClick={() => setAt('')}>
          Prikaži sada
        </button>
        <ActionButton
          disabled={!canManage}
          confirm="Promeniti status rack-a? Neaktivan rack ne prima opremu i rezervacije."
          action={() =>
            command(`/racks/${id}/${rack.isActive ? 'deactivate' : 'activate'}`, 'POST', {
              version: rack.version,
            })
          }
        >
          {rack.isActive ? 'Deaktiviraj rack' : 'Aktiviraj rack'}
        </ActionButton>
      </div>
      <div className="rack-grid">
        <div>
          <RackUGrid rows={layout.rows} />
        </div>
        <div>
          <PlacementsPanel layout={layout} catalog={catalog.data} canManage={canManage} />
          <ReservationsPanel rack={rack} asOfUtc={layout.capacity.asOfUtc} canManage={canManage} />
          <SuggestionsPanel rackId={rack.id} catalog={catalog.data} canManage={canManage} />
          <RackDetailsPanel rack={rack} canManage={canManage} />
        </div>
      </div>
    </>
  );
}
