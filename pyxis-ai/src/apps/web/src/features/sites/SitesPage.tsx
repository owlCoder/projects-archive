import { useState } from 'react';
import { Link } from 'react-router';
import type { PageOfSiteDto, RegionDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { usePermissions } from '../../shared/auth/usePermissions';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Header, Tag, Loading } from '../../shared/ui/Layout';
import { ActionForm } from '../../shared/ui/ActionForm';
import { options } from '../../shared/forms/fields';

export function SitesPage() {
  const [region, setRegion] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const regions = useApi<RegionDto[]>('/regions');
  const params = new URLSearchParams({ page: String(page), pageSize: '25' });
  if (region) params.set('regionCode', region);
  if (status) params.set('status', status);
  const sites = useApi<PageOfSiteDto>(`/sites?${params}`);
  const command = useCommand();
  const canManage = usePermissions().includes(Permissions.infrastructureManage);
  return (
    <>
      <Header eyebrow="Infrastruktura / Lokacije" title="Lokacije data centra">
        <Tag>{sites.data?.total ?? '—'} lokacije</Tag>
      </Header>
      <div className="filters">
        <label>
          Region
          <select
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Svi regioni</option>
            {regions.data?.map((r) => (
              <option key={r.id} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Svi statusi</option>
            {options('Draft', 'Active', 'TemporarilyClosed', 'Deactivated').map((x) => (
              <option key={x.value}>{x.value}</option>
            ))}
          </select>
        </label>
      </div>
      <ErrorNotice
        error={sites.error}
        retry={() => {
          void sites.refetch();
        }}
      />
      {sites.isLoading && <Loading />}
      <div className="table-frame">
        <table aria-label="Lokacije data centra">
          <thead>
            <tr>
              <th>Kod / lokacija</th>
              <th>Status</th>
              <th>Region</th>
              <th>Adresa</th>
              <th>Kritičnost</th>
            </tr>
          </thead>
          <tbody>
            {sites.data?.items.map((site) => (
              <tr key={site.id}>
                <td>
                  <Link className="record-link" to={`/sites/${site.id}`}>
                    <span className="code">{site.code}</span>
                    <strong>{site.name}</strong>
                  </Link>
                </td>
                <td>
                  <Tag>{site.status}</Tag>
                </td>
                <td>{regions.data?.find((r) => r.id === site.regionId)?.name ?? '—'}</td>
                <td>{site.address}</td>
                <td>
                  <Tag>{site.criticality}</Tag>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sites.data && (
        <div className="actions" aria-label="Stranice lokacija">
          <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            Prethodna stranica
          </button>
          <span>Stranica {page}</span>
          <button disabled={page * 25 >= sites.data.total} onClick={() => setPage((p) => p + 1)}>
            Sledeća stranica
          </button>
        </div>
      )}
      {sites.data?.items.length === 0 && (
        <p className="empty">Nema lokacija za izabrane filtere.</p>
      )}
      {canManage && (
        <Panel title="Nova lokacija">
          <ActionForm
            collapsible
            title="Kreiranje lokacije"
            submit="Kreiraj lokaciju"
            fields={[
              { name: 'code', label: 'Kod lokacije' },
              { name: 'name', label: 'Naziv lokacije' },
              { name: 'address', label: 'Adresa' },
              {
                name: 'regionId',
                label: 'Geografski region',
                options: regions.data?.map((x) => ({ value: x.id, label: x.name })) ?? [],
              },
            ]}
            onSubmit={(v) => command('/sites', 'POST', { ...v, version: 1 })}
          />
        </Panel>
      )}
    </>
  );
}
