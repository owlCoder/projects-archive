import { useRef, useState } from 'react';
import type { AssetInput, AssetImportDto } from '../../shared/api/contracts';
import { parseAssetCsv, sampleCsv } from './csv';
import { useCommand } from '../../shared/api/hooks';
import { ErrorNotice } from '../../shared/ui/ErrorNotice';
import { Panel } from '../../shared/ui/Layout';

export function ImportPanel({ disabled }: { disabled: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<AssetInput[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState<number>();
  const command = useCommand();
  return (
    <Panel title="Bulk import opreme">
      <p className="empty">
        CSV do 100 redova. Svi redovi se upisuju zajedno; greška poništava ceo uvoz.
      </p>
      <div className="actions">
        <button disabled={disabled || busy} onClick={() => file.current?.click()}>
          Izaberi CSV
        </button>
        <a
          download="pyxis-oprema.csv"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(sampleCsv)}`}
        >
          Preuzmi CSV šablon
        </a>
        <span>{name}</span>
      </div>
      <input
        ref={file}
        hidden
        type="file"
        accept=".csv,text/csv"
        aria-label="CSV fajl"
        onChange={async (e) => {
          const selected = e.target.files?.[0];
          setRows([]);
          setImported(undefined);
          setError(undefined);
          if (!selected) return;
          setName(selected.name);
          try {
            if (selected.size > 1024 * 1024) throw new Error('CSV je ograničen na 1 MB.');
            setRows(parseAssetCsv(await selected.text()));
          } catch (failure) {
            setError(failure);
          }
        }}
      />
      {rows.length > 0 && (
        <>
          <div className="table-frame">
            <table aria-label="Pregled CSV uvoza">
              <thead>
                <tr>
                  <th>Kod</th>
                  <th>Naziv</th>
                  <th>Tip</th>
                  <th>Serijski broj</th>
                  <th>U / kg</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    <td className="code">{row.code}</td>
                    <td>{row.name}</td>
                    <td>{row.type}</td>
                    <td>{row.serialNumber ?? '—'}</td>
                    <td>
                      {row.heightU}U / {row.weightKg ?? '—'}kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="actions">
            <button
              className="primary"
              disabled={disabled || busy || imported !== undefined}
              onClick={async () => {
                setBusy(true);
                setError(undefined);
                try {
                  const result = await command<AssetImportDto>('/assets/import', 'POST', { rows });
                  setImported(result.importedCount);
                } catch (failure) {
                  setError(failure);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? 'Uvoz…' : `Uvezi ${rows.length} uređaja`}
            </button>
          </div>
        </>
      )}
      <ErrorNotice error={error} />
      {imported !== undefined && <p role="status">Uvezeno uređaja: {imported}.</p>}
    </Panel>
  );
}
