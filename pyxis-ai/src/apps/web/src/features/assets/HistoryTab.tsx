import { useState } from 'react';
import type { PageOfAssetChangeDto } from '../../shared/api/contracts';
import { useApi } from '../../shared/api/hooks';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel } from '../../shared/ui/Layout';

const pageSize = 25;

export function HistoryTab({ assetId }: { assetId: string }) {
  const [historyPage, setHistoryPage] = useState(1);
  const history = useApi<PageOfAssetChangeDto>(
    `/assets/${assetId}/history?page=${historyPage}&pageSize=${pageSize}`,
  );
  return (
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
          disabled={!history.data || historyPage * pageSize >= history.data.total}
          onClick={() => setHistoryPage((p) => p + 1)}
        >
          Sledeća stranica
        </button>
      </div>
    </Panel>
  );
}
