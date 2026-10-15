import { useState } from 'react';
import { Link } from 'react-router';
import type { AssetDto, PageOfAssetDto } from '../../shared/api/contracts';
import { ImportPanel } from './ImportPanel';
import { assetTypeOptions, zonePurposeOptions } from './assetOptions';
import { useApi, useCommand } from '../../shared/api/hooks';
import { usePermissions } from '../../shared/auth/usePermissions';
import { numberOf, optionalNumber } from '../../shared/forms/values';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Header, Tag, Loading } from '../../shared/ui/Layout';
import { ActionForm } from '../../shared/ui/ActionForm';

const states = [
  'Received',
  'Installed',
  'Operational',
  'Maintenance',
  'InRepair',
  'Retired',
  'Decommissioned',
];

export function AssetsPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [showImport, setShowImport] = useState(false);
  const query = useApi<PageOfAssetDto>(
    `/assets?${new URLSearchParams({ q, status, page: String(page), pageSize: '25' })}`,
  );
  const command = useCommand();
  const manage = usePermissions().includes(Permissions.assetsManage);
  return (
    <>
      <Header eyebrow="Inventar / IT oprema" title="Oprema">
        <button disabled={!manage} onClick={() => setShowImport((v) => !v)}>
          {showImport ? 'Zatvori import' : 'Bulk import'}
        </button>
      </Header>
      <div className="filters">
        <label>
          Pretraga opreme
          <input
            type="search"
            placeholder="Kod, naziv ili serijski broj"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Životni ciklus
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Svi statusi</option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <span className="result-count">{query.data?.total ?? '—'} uređaja</span>
      </div>
      <ErrorNotice error={query.error} />
      {query.isLoading && <Loading />}
      <div className="table-frame">
        <table aria-label="Inventar opreme">
          <thead>
            <tr>
              <th>Oprema</th>
              <th>Tip</th>
              <th>Serijski broj</th>
              <th>Životni ciklus</th>
              <th>U</th>
              <th>Masa (kg)</th>
            </tr>
          </thead>
          <tbody>
            {query.data?.items.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link className="record-link" to={`/assets/${a.id}`}>
                    <span className="code">{a.code}</span>
                    <strong>{a.name}</strong>
                  </Link>
                </td>
                <td>{a.type}</td>
                <td className="code">{a.serialNumber ?? '—'}</td>
                <td>
                  <Tag>{a.status}</Tag>
                </td>
                <td>{a.heightU}</td>
                <td>{a.weightKg ?? 'Nepoznato'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {query.data?.items.length === 0 && <p className="empty">Nema opreme za izabrane filtere.</p>}
      <div className="actions">
        <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
          Prethodna stranica
        </button>
        <span>Stranica {page}</span>
        <button
          disabled={!query.data || page * 25 >= query.data.total}
          onClick={() => setPage((p) => p + 1)}
        >
          Sledeća stranica
        </button>
      </div>
      {manage && (
        <Panel title="Prijem opreme">
          <ActionForm
            collapsible
            title="Nova oprema"
            submit="Primi opremu"
            fields={[
              { name: 'code', label: 'Inventarski kod' },
              { name: 'name', label: 'Naziv opreme' },
              { name: 'type', label: 'Tip opreme', options: assetTypeOptions },
              { name: 'serialNumber', label: 'Serijski broj', required: false },
              {
                name: 'heightU',
                label: 'Visina opreme (U)',
                type: 'number',
                min: 1,
                max: 60,
                step: '1',
              },
              {
                name: 'weightKg',
                label: 'Masa opreme (kg)',
                type: 'number',
                min: 0,
                step: '0.01',
                required: false,
              },
              { name: 'purpose', label: 'Kompatibilna namena', options: zonePurposeOptions },
            ]}
            onSubmit={(v) =>
              command<AssetDto>('/assets', 'POST', {
                code: v.code,
                name: v.name,
                type: v.type,
                serialNumber: v.serialNumber?.trim() || null,
                heightU: numberOf(v, 'heightU'),
                weightKg: optionalNumber(v, 'weightKg'),
                allowedPurposes: [v.purpose],
              })
            }
          />
        </Panel>
      )}
      {showImport && <ImportPanel disabled={!manage} />}
    </>
  );
}
