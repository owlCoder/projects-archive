import { useState } from 'react';
import { useParams } from 'react-router';
import type {
  SiteDto,
  RegionDto,
  FacilityDto,
  BuildingDto,
  CapacityDto,
  ContinuityPlanDto,
  ResponsibilityDto,
  IdentityRefDto,
} from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { usePermissions } from '../../shared/auth/usePermissions';
import { toUtcIso } from '../../shared/forms/values';
import { Permissions } from '../../shared/auth/permissions';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Header, Crumbs, Tag, Loading } from '../../shared/ui/Layout';
import { Capacity } from '../../shared/ui/Capacity';
import { EntityList } from '../../shared/ui/EntityList';
import { ActionForm } from '../../shared/ui/ActionForm';
import { options } from '../../shared/forms/fields';
import { ActionButton } from '../../shared/ui/ActionButton';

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
  const canManage = permissions.includes(Permissions.infrastructureManage);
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
                { ...v, reviewedAtUtc: toUtcIso(v.reviewedAtUtc ?? '') },
              )
            }
          />
        </Panel>
      )}
    </>
  );
}
