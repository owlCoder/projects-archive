import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useApi, useCommand, usePermissions, n, optionalNumber } from '../../shared/api/client';
import type {
  AssetDto,
  AssetDetailDto,
  PageOfAssetDto,
  PageOfAssetChangeDto,
  ComponentDto,
  PageOfRmaDto,
  PlacementTargetDto,
} from '../../shared/api/contracts';
import {
  ActionButton,
  ActionForm,
  ErrorNotice,
  Header,
  Loading,
  Panel,
  Tag,
  options,
} from '../../shared/ui/components';
import { ImportPanel } from './ImportPanel';
const types = options('Server', 'GpuServer', 'StorageDevice', 'NetworkDevice', 'Other');
const purposes = options('IT', 'Network', 'Storage', 'Utilities', 'Mixed');
const states = [
  'Received',
  'Installed',
  'Operational',
  'Maintenance',
  'InRepair',
  'Retired',
  'Decommissioned',
];
const tabs = [
  { id: 'lifecycle', label: 'Životni ciklus' },
  { id: 'components', label: 'Komponente' },
  { id: 'rma', label: 'RMA' },
  { id: 'history', label: 'Istorija' },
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
  const manage = usePermissions().includes('assets:manage');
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
              { name: 'type', label: 'Tip opreme', options: types },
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
              { name: 'purpose', label: 'Kompatibilna namena', options: purposes },
            ]}
            onSubmit={(v) =>
              command<AssetDto>('/assets', 'POST', {
                code: v.code,
                name: v.name,
                type: v.type,
                serialNumber: v.serialNumber?.trim() || null,
                heightU: n(v, 'heightU'),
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
export function AssetPage() {
  const { id } = useParams();
  const [tab, setTab] = useState('lifecycle');
  const [historyPage, setHistoryPage] = useState(1);
  const [rmaPage, setRmaPage] = useState(1);
  const query = useApi<AssetDetailDto>(id ? `/assets/${id}` : undefined);
  const asset = query.data?.asset;
  const components = useApi<ComponentDto[]>(
    asset && tab === 'components' ? `/assets/${id}/components` : undefined,
  );
  const rmas = useApi<PageOfRmaDto>(
    asset && tab === 'rma' ? `/assets/${id}/rmas?page=${rmaPage}&pageSize=25` : undefined,
  );
  const history = useApi<PageOfAssetChangeDto>(
    asset && tab === 'history'
      ? `/assets/${id}/history?page=${historyPage}&pageSize=25`
      : undefined,
  );
  const targets = useApi<PlacementTargetDto[]>(asset ? '/assets/placement-targets' : undefined);
  const command = useCommand();
  const manage = usePermissions().includes('assets:manage');
  if (query.error) return <ErrorNotice error={query.error} />;
  if (!asset) return <Loading />;
  const targetOptions = targets.data?.map((t) => ({ value: t.id, label: t.label })) ?? [];
  const location = query.data?.location;
  return (
    <>
      <nav className="crumbs" aria-label="Putanja opreme">
        <Link to="/assets">Oprema</Link> / {asset.code}
      </nav>
      <Header eyebrow={`${asset.code} / ${asset.type}`} title={asset.name}>
        <Tag>{asset.status}</Tag>
      </Header>
      <div className="table-frame">
        <dl className="asset-facts">
          <div>
            <dt>Serijski broj</dt>
            <dd className="code">{asset.serialNumber ?? 'Nije evidentiran'}</dd>
          </div>
          <div>
            <dt>Fizički profil</dt>
            <dd>
              {asset.heightU}U · {asset.weightKg ?? 'Nepoznata masa'}{' '}
              {asset.weightKg === null ? '' : 'kg'}
            </dd>
          </div>
          <div>
            <dt>Lokacija</dt>
            <dd>
              {location ? (
                <Link to={`/racks/${location.rackId}`}>
                  {location.label} · U{location.startU}–U{location.startU + location.heightU - 1}
                </Link>
              ) : (
                'Van rack-a'
              )}
            </dd>
          </div>
        </dl>
      </div>
      <div className="tabbar" role="tablist" aria-label="Podaci opreme">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            id={`asset-tab-${t.id}`}
            data-tab={t.id}
            role="tab"
            aria-selected={tab === t.id}
            aria-controls="asset-tab-panel"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
              e.preventDefault();
              const next =
                e.key === 'Home'
                  ? 0
                  : e.key === 'End'
                    ? tabs.length - 1
                    : (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
              const target = tabs[next];
              if (target) {
                setTab(target.id);
                e.currentTarget.parentElement
                  ?.querySelector<HTMLButtonElement>(`[data-tab="${target.id}"]`)
                  ?.focus();
              }
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="asset-tab-panel" aria-labelledby={`asset-tab-${tab}`}>
        {tab === 'lifecycle' && (
          <div className="columns">
            <Panel title="Operativne promene">
              <ErrorNotice error={targets.error} />
              <ActionForm
                collapsible
                key={`metadata-${asset.version}`}
                title="Podaci opreme"
                submit="Sačuvaj podatke opreme"
                disabled={!manage || asset.status === 'Decommissioned'}
                fields={[
                  { name: 'code', label: 'Inventarski kod', value: asset.code },
                  { name: 'name', label: 'Naziv opreme', value: asset.name },
                  { name: 'type', label: 'Tip opreme', options: types, value: asset.type },
                  {
                    name: 'serialNumber',
                    label: 'Serijski broj',
                    required: false,
                    value: asset.serialNumber ?? '',
                  },
                  {
                    name: 'heightU',
                    label: 'Visina opreme (U)',
                    type: 'number',
                    min: 1,
                    max: 60,
                    step: '1',
                    value: String(asset.heightU),
                  },
                  {
                    name: 'weightKg',
                    label: 'Masa opreme (kg)',
                    type: 'number',
                    min: 0,
                    step: '0.01',
                    required: false,
                    value: String(asset.weightKg ?? ''),
                  },
                  {
                    name: 'purpose',
                    label: 'Kompatibilna namena',
                    options: purposes,
                    value: asset.allowedPurposes[0],
                  },
                ]}
                onSubmit={(v) =>
                  command(`/assets/${id}`, 'PUT', {
                    asset: {
                      code: v.code,
                      name: v.name,
                      type: v.type,
                      serialNumber: v.serialNumber?.trim() || null,
                      heightU: n(v, 'heightU'),
                      weightKg: optionalNumber(v, 'weightKg'),
                      allowedPurposes: [v.purpose],
                    },
                    version: asset.version,
                  })
                }
              />

              {asset.status === 'Received' && (
                <ActionForm
                  collapsible
                  title="Instalacija opreme"
                  submit="Instaliraj opremu"
                  disabled={!manage}
                  fields={[
                    { name: 'rackId', label: 'Ciljni rack', options: targetOptions },
                    {
                      name: 'startU',
                      label: 'Početni U',
                      type: 'number',
                      min: 1,
                      max: 60,
                      step: '1',
                    },
                  ]}
                  onSubmit={(v) =>
                    command(`/assets/${id}/install`, 'POST', {
                      rackId: v.rackId,
                      startU: n(v, 'startU'),
                      reservationId: null,
                    })
                  }
                />
              )}
              {location && (
                <>
                  <ActionForm
                    collapsible
                    key={`status-${asset.version}`}
                    title="Operativni status"
                    submit="Sačuvaj status opreme"
                    disabled={!manage}
                    fields={[
                      {
                        name: 'status',
                        label: 'Novi operativni status',
                        options: options('Operational', 'Maintenance'),
                      },
                    ]}
                    onSubmit={(v) =>
                      command(`/assets/${id}/status`, 'PUT', { ...v, version: asset.version })
                    }
                  />
                  <ActionForm
                    collapsible
                    title="Premeštanje opreme"
                    submit="Premesti uređaj"
                    disabled={!manage}
                    fields={[
                      { name: 'targetRackId', label: 'Novi rack', options: targetOptions },
                      {
                        name: 'targetStartU',
                        label: 'Nova početna U pozicija',
                        type: 'number',
                        min: 1,
                        max: 60,
                        step: '1',
                      },
                    ]}
                    onSubmit={(v) =>
                      command(`/assets/${id}/move`, 'POST', {
                        targetRackId: v.targetRackId,
                        targetStartU: n(v, 'targetStartU'),
                      })
                    }
                  />
                </>
              )}
              {!manage && (
                <p className="empty">
                  Prikaz je dostupan; promene zahtevaju pravo za upravljanje opremom.
                </p>
              )}
            </Panel>
            <Panel title="Povlačenje i dekomisija">
              {!['Retired', 'Decommissioned', 'InRepair'].includes(asset.status) && (
                <ActionForm
                  collapsible
                  key={`retire-${asset.version}`}
                  title="Povlačenje opreme"
                  submit="Povuci opremu"
                  disabled={!manage}
                  fields={[{ name: 'reason', label: 'Razlog povlačenja', type: 'textarea' }]}
                  onSubmit={(v) =>
                    command(`/assets/${id}/retire`, 'POST', { ...v, version: asset.version })
                  }
                />
              )}
              {asset.status === 'Retired' && (
                <ActionForm
                  collapsible
                  key={asset.version}
                  title="Dekomisija opreme"
                  submit="Potvrdi dekomisiju"
                  disabled={!manage}
                  fields={[{ name: 'reason', label: 'Razlog dekomisije', type: 'textarea' }]}
                  onSubmit={(v) =>
                    command(`/assets/${id}/decommission`, 'POST', { ...v, version: asset.version })
                  }
                />
              )}
              <p className="empty">
                Povlačenje oslobađa fizičko mesto. Dekomisija je završno stanje; istorija se čuva.
              </p>
            </Panel>
          </div>
        )}
        {tab === 'components' && (
          <Panel title="Komponentni inventar">
            <ErrorNotice error={components.error} />
            <div className="table-frame">
              <table aria-label="Komponente servera">
                <thead>
                  <tr>
                    <th>Slot</th>
                    <th>Komponenta</th>
                    <th>Tip</th>
                    <th>Serijski broj</th>
                    <th>Komada</th>
                    <th>Akcija</th>
                  </tr>
                </thead>
                <tbody>
                  {components.data?.map((c) => (
                    <tr key={c.id}>
                      <td className="code">{c.slot}</td>
                      <td>{c.name}</td>
                      <td>{c.type}</td>
                      <td className="code">{c.serialNumber ?? '—'}</td>
                      <td>{c.quantity}</td>
                      <td>
                        <ActionButton
                          disabled={!manage || !['Received', 'Maintenance'].includes(asset.status)}
                          confirm="Ukloniti komponentu iz inventara?"
                          action={() => command(`/assets/${id}/components/${c.id}`, 'DELETE')}
                        >
                          Ukloni
                        </ActionButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ActionForm
              collapsible
              title="Nova komponenta"
              submit="Dodaj komponentu"
              disabled={
                !manage ||
                !['Server', 'GpuServer'].includes(asset.type) ||
                !['Received', 'Maintenance'].includes(asset.status)
              }
              fields={[
                { name: 'slot', label: 'Slot komponente' },
                { name: 'name', label: 'Naziv komponente' },
                {
                  name: 'type',
                  label: 'Vrsta komponente',
                  options: options('Cpu', 'Gpu', 'Memory', 'Disk', 'Network', 'Other'),
                },
                { name: 'serialNumber', label: 'Serijski broj komponente', required: false },
                {
                  name: 'quantity',
                  label: 'Količina',
                  type: 'number',
                  min: 1,
                  max: 1024,
                  step: '1',
                  value: '1',
                },
              ]}
              onSubmit={(v) =>
                command(`/assets/${id}/components`, 'POST', {
                  ...v,
                  serialNumber: v.serialNumber?.trim() || null,
                  quantity: n(v, 'quantity'),
                })
              }
            />
            <p className="empty">
              Komponente se menjaju pri prijemu ili tokom održavanja servera. Masa uređaja obuhvata
              celokupnu opremu.
            </p>
          </Panel>
        )}
        {tab === 'rma' && (
          <Panel title="Povrat i servis — RMA">
            <ErrorNotice error={rmas.error} />
            {rmas.data?.items.map((m) => (
              <article className="rma-record" key={m.id}>
                <div className="actions">
                  <strong>{m.reference}</strong>
                  <Tag>{m.status}</Tag>
                </div>
                <p>{m.reason}</p>
                {m.resolution && <p>{m.resolution}</p>}
                {m.status === 'Open' && (
                  <ActionButton
                    disabled={!manage}
                    confirm="Poslati opremu na servis i osloboditi rack mesto?"
                    action={() => command(`/rmas/${m.id}/ship`, 'POST', { version: m.version })}
                  >
                    Pošalji na servis
                  </ActionButton>
                )}
                {m.status === 'Shipped' && (
                  <ActionForm
                    collapsible
                    title="Rezultat RMA"
                    submit="Evidentiraj povrat"
                    disabled={!manage}
                    fields={[{ name: 'resolution', label: 'Rezultat servisa', type: 'textarea' }]}
                    onSubmit={(v) =>
                      command(`/rmas/${m.id}/resolve`, 'POST', { ...v, version: m.version })
                    }
                  />
                )}
              </article>
            ))}
            <div className="actions">
              <button disabled={rmaPage === 1} onClick={() => setRmaPage((p) => p - 1)}>
                Prethodna stranica
              </button>
              <span>Stranica {rmaPage}</span>
              <button
                disabled={!rmas.data || rmaPage * 25 >= rmas.data.total}
                onClick={() => setRmaPage((p) => p + 1)}
              >
                Sledeća stranica
              </button>
            </div>
            <ActionForm
              collapsible
              title="Novi RMA zahtev"
              submit="Otvori RMA"
              disabled={
                !manage ||
                ['Retired', 'Decommissioned', 'InRepair'].includes(asset.status) ||
                !!rmas.data?.items.some((m) => m.status !== 'Resolved')
              }
              fields={[
                { name: 'reference', label: 'RMA referenca' },
                { name: 'reason', label: 'Opis kvara', type: 'textarea' },
              ]}
              onSubmit={(v) => command(`/assets/${id}/rmas`, 'POST', v)}
            />
          </Panel>
        )}
        {tab === 'history' && (
          <Panel title="Istorija promena">
            <ErrorNotice error={history.error} />
            <div className="table-frame">
              <table aria-label="Istorija životnog ciklusa">
                <thead>
                  <tr>
                    <th>Vreme</th>
                    <th>Promena</th>
                    <th>Stanje</th>
                    <th>Detalji</th>
                    <th>Actor</th>
                  </tr>
                </thead>
                <tbody>
                  {history.data?.items.map((h) => (
                    <tr key={h.id}>
                      <td>{new Date(h.atUtc).toLocaleString('sr-Latn')}</td>
                      <td>{h.action}</td>
                      <td>
                        {h.before} → {h.after}
                      </td>
                      <td>{h.detail}</td>
                      <td className="code" title={h.actorId}>
                        {h.actorId.slice(0, 8)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="actions">
              <button disabled={historyPage === 1} onClick={() => setHistoryPage((p) => p - 1)}>
                Prethodna stranica
              </button>
              <span>Stranica {historyPage}</span>
              <button
                disabled={!history.data || historyPage * 25 >= history.data.total}
                onClick={() => setHistoryPage((p) => p + 1)}
              >
                Sledeća stranica
              </button>
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}
