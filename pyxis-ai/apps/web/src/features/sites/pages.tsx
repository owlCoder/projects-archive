import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useApi, useCommand, usePermissions, utc } from '../../shared/api/client';
import type {
  SiteDto,
  PageOfSiteDto,
  RegionDto,
  FacilityDto,
  BuildingDto,
  CapacityDto,
  ContinuityPlanDto,
  ResponsibilityDto,
  IdentityRefDto,
} from '../../shared/api/contracts';
import {
  ActionButton,
  ActionForm,
  Capacity,
  Crumbs,
  EntityList,
  ErrorNotice,
  Header,
  Loading,
  Panel,
  Tag,
  options,
} from '../../shared/ui/components';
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
  const canManage = usePermissions().includes('infrastructure:manage');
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
function FacilityPanel({ facility, disabled }: { facility: FacilityDto; disabled: boolean }) {
  const buildings = useApi<BuildingDto[]>(`/facilities/${facility.id}/buildings`);
  const command = useCommand();
  return (
    <Panel title={`${facility.code} · ${facility.name}`}>
      <ErrorNotice error={buildings.error} />
      <EntityList
        rows={buildings.data ?? []}
        path="/buildings"
        empty="Nema objekata u kompleksu."
      />
      <ActionForm
        collapsible
        title="Novi objekat"
        submit="Dodaj objekat"
        disabled={disabled}
        fields={[
          { name: 'code', label: 'Kod objekta' },
          { name: 'name', label: 'Naziv objekta' },
        ]}
        onSubmit={(v) => command(`/facilities/${facility.id}/buildings`, 'POST', v)}
      />
    </Panel>
  );
}
export function SitePage() {
  const [formTime] = useState(Date.now);
  const { id } = useParams();
  const query = useApi<SiteDto>(id ? `/sites/${id}` : undefined);
  const site = query.data;
  const permissions = usePermissions();
  const canManage = permissions.includes('infrastructure:manage');
  const capacity = useApi<CapacityDto>(site ? `/sites/${id}/capacity` : undefined);
  const facilities = useApi<FacilityDto[]>(site ? `/sites/${id}/facilities` : undefined);
  const regions = useApi<RegionDto[]>('/regions');
  const persons = useApi<IdentityRefDto[]>(canManage ? '/demo/identities' : undefined);
  const responsible = useApi<ResponsibilityDto[]>(site ? `/sites/${id}/responsibles` : undefined);
  const plans = useApi<ContinuityPlanDto[]>(
    site && canManage ? `/sites/${id}/continuity-plans` : undefined,
  );
  const command = useCommand();
  if (query.error) return <ErrorNotice error={query.error} />;
  if (!site) return <Loading />;
  return (
    <>
      <Crumbs items={[]} />
      <Header eyebrow={`${site.code} · ${site.address}`} title={site.name}>
        <Tag>{site.status}</Tag>
      </Header>
      <ErrorNotice error={capacity.error} />
      <Capacity data={capacity.data} />
      <div className="actions">
        {canManage && (
          <>
            <ActionButton
              action={() => command(`/sites/${id}/activate`, 'POST', { version: site.version })}
            >
              Aktiviraj
            </ActionButton>
            <ActionButton
              confirm="Privremeno zatvoriti lokaciju? Nova instalacija i rezervacija će biti onemogućene."
              action={() => command(`/sites/${id}/close`, 'POST', { version: site.version })}
            >
              Privremeno zatvori
            </ActionButton>
            <ActionButton
              confirm="Deaktivirati lokaciju? Postojeći resursi ostaju sačuvani."
              action={() => command(`/sites/${id}/deactivate`, 'POST', { version: site.version })}
            >
              Deaktiviraj
            </ActionButton>
          </>
        )}
      </div>
      <div className="columns">
        <div>
          <Panel title="Podaci lokacije">
            <ActionForm
              collapsible
              key={site.version}
              title="Izmena lokacije"
              submit="Sačuvaj lokaciju"
              disabled={!canManage}
              fields={[
                { name: 'code', label: 'Kod lokacije', value: site.code },
                { name: 'name', label: 'Naziv lokacije', value: site.name },
                { name: 'address', label: 'Adresa', value: site.address },
                {
                  name: 'regionId',
                  label: 'Region lokacije',
                  value: site.regionId,
                  options: regions.data?.map((x) => ({ value: x.id, label: x.name })) ?? [],
                },
              ]}
              onSubmit={(v) => command(`/sites/${id}`, 'PUT', { ...v, version: site.version })}
            />
            <ActionForm
              collapsible
              key={`criticality-${site.version}`}
              title="Kritičnost lokacije"
              submit="Sačuvaj kritičnost"
              disabled={!canManage}
              fields={[
                {
                  name: 'criticality',
                  label: 'Kritičnost',
                  value: site.criticality,
                  options: options('Low', 'Standard', 'Critical'),
                },
              ]}
              onSubmit={(v) =>
                command(`/sites/${id}/criticality`, 'PUT', { ...v, version: site.version })
              }
            />
          </Panel>
          <Panel title="Odgovorne osobe">
            <ErrorNotice error={responsible.error} />
            <ul className="entity-list">
              {responsible.data?.map((p) => (
                <li key={p.id}>
                  {p.displayName} · {p.function}
                  {canManage && (
                    <ActionButton
                      action={() =>
                        command(
                          `/sites/${id}/responsibles`,
                          'PUT',
                          responsible.data
                            ?.filter((x) => x.id !== p.id)
                            .map((x) => ({ identityRef: x.identityRef, function: x.function })),
                        )
                      }
                    >
                      Ukloni odgovornost
                    </ActionButton>
                  )}
                </li>
              ))}
            </ul>
            <ActionForm
              collapsible
              title="Dodela odgovornosti"
              submit="Dodaj odgovornu osobu"
              disabled={!canManage}
              fields={[
                {
                  name: 'identityRef',
                  label: 'Identitet osobe',
                  options: persons.data?.map((p) => ({ value: p.id, label: p.displayName })) ?? [],
                },
                { name: 'function', label: 'Operativna odgovornost' },
              ]}
              onSubmit={(v) =>
                command(`/sites/${id}/responsibles`, 'PUT', [
                  ...(responsible.data ?? []).map((x) => ({
                    identityRef: x.identityRef,
                    function: x.function,
                  })),
                  v,
                ])
              }
            />
          </Panel>
        </div>
        <div>
          <Panel title="Kompleksi i objekti">
            <ErrorNotice error={facilities.error} />
            <ActionForm
              collapsible
              title="Novi kompleks"
              submit="Dodaj kompleks"
              disabled={!canManage}
              fields={[
                { name: 'code', label: 'Kod kompleksa' },
                { name: 'name', label: 'Naziv kompleksa' },
              ]}
              onSubmit={(v) => command(`/sites/${id}/facilities`, 'POST', v)}
            />
          </Panel>
          {facilities.data?.map((f) => (
            <FacilityPanel key={f.id} facility={f} disabled={!canManage} />
          ))}
        </div>
      </div>
      {canManage && (
        <Panel title="Plan kontinuiteta · istorija verzija">
          <ErrorNotice error={plans.error} />
          <div className="history">
            {plans.data?.map((p) => (
              <article key={p.id}>
                <strong>
                  Verzija {p.revision} · {p.summary}
                </strong>
                <p>{p.recoveryContacts}</p>
                <pre>{p.procedure}</pre>
                <time>Pregledano {new Date(p.reviewedAtUtc).toLocaleString('sr-Latn')}</time>
              </article>
            ))}
          </div>
          <ActionForm
            collapsible
            title="Nova verzija plana kontinuiteta"
            submit="Objavi novu verziju"
            fields={[
              { name: 'summary', label: 'Sažetak plana' },
              { name: 'recoveryContacts', label: 'Kontakti za oporavak' },
              { name: 'procedure', label: 'Postupak oporavka', type: 'textarea' },
              {
                name: 'reviewedAtUtc',
                label: 'Datum pregleda (UTC)',
                type: 'datetime-local',
                value: new Date(formTime).toISOString().slice(0, 16),
              },
            ]}
            onSubmit={(v) =>
              command(
                `/sites/${id}/continuity-plans${plans.data?.[0] ? `/${plans.data[0].id}` : ''}`,
                plans.data?.[0] ? 'PUT' : 'POST',
                { ...v, reviewedAtUtc: utc(v.reviewedAtUtc ?? '') },
              )
            }
          />
        </Panel>
      )}
    </>
  );
}
export function RegionsPage() {
  const regions = useApi<RegionDto[]>('/regions');
  const command = useCommand();
  const canManage = usePermissions().includes('infrastructure:manage');
  return (
    <>
      <Header eyebrow="Katalog / Geografski regioni" title="Geografski regioni" />
      <ErrorNotice error={regions.error} />
      <Panel title="Katalog regiona">
        <table>
          <thead>
            <tr>
              <th>Kod</th>
              <th>Naziv</th>
              <th>Akcija</th>
            </tr>
          </thead>
          <tbody>
            {regions.data?.map((x) => (
              <tr key={x.id}>
                <td className="code">{x.code}</td>
                <td>{x.name}</td>
                <td>
                  {canManage && (
                    <ActionButton
                      confirm="Obrisati region? Region sa lokacijama se ne može obrisati."
                      action={() => command(`/regions/${x.id}`, 'DELETE')}
                    >
                      Obriši prazan region
                    </ActionButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {canManage && (
          <ActionForm
            collapsible
            title="Novi region"
            submit="Dodaj region"
            fields={[
              { name: 'code', label: 'Kod regiona' },
              { name: 'name', label: 'Naziv regiona' },
            ]}
            onSubmit={(v) => command('/regions', 'POST', v)}
          />
        )}
      </Panel>
    </>
  );
}
