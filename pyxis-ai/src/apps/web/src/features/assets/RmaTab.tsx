import { useState } from 'react';
import type { AssetDto, PageOfRmaDto } from '../../shared/api/contracts';
import { useApi, useCommand } from '../../shared/api/hooks';
import { ActionButton } from '../../shared/ui/ActionButton';
import { ActionForm } from '../../shared/ui/ActionForm';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel, Tag } from '../../shared/ui/Layout';

const pageSize = 25;

export function RmaTab({ asset, manage }: { asset: AssetDto; manage: boolean }) {
  const id = asset.id;
  const [rmaPage, setRmaPage] = useState(1);
  const rmas = useApi<PageOfRmaDto>(`/assets/${id}/rmas?page=${rmaPage}&pageSize=${pageSize}`);
  const command = useCommand();
  return (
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
          disabled={!rmas.data || rmaPage * pageSize >= rmas.data.total}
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
        onSubmit={(v) => command(`/assets/${id}/rmas`, 'POST', { ...v, version: asset.version })}
      />
    </Panel>
  );
}
