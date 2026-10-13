import { z } from 'zod';
import type { AssetInput } from '../../shared/api/contracts';

const columns = ['code', 'name', 'type', 'serialnumber', 'heightu', 'weightkg', 'allowedpurposes'];

const schema = z.object({
  code: z.string().min(1).max(40),
  name: z.string().min(1).max(200),
  type: z.enum(['Server', 'GpuServer', 'StorageDevice', 'NetworkDevice', 'Other']),
  serialNumber: z.string().max(100).nullable(),
  heightU: z.number().int().min(1).max(60),
  weightKg: z.number().min(0).nullable(),
  allowedPurposes: z
    .array(z.enum(['IT', 'Network', 'Storage', 'Utilities', 'Mixed']))
    .min(1)
    .max(5),
});

export const sampleCsv =
  'code,name,type,serialNumber,heightU,weightKg,allowedPurposes\nSRV-001,Compute server,Server,SN-001,4,120,IT;Mixed\n';

export function parseAssetCsv(text: string): AssetInput[] {
  if (text.length > 1024 * 1024) throw new Error('CSV je ograničen na 1 MB.');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let endedQuote = false;
  const finishField = () => {
    row.push(field);
    field = '';
    endedQuote = false;
  };
  const finishRow = () => {
    finishField();
    if (row.some((v) => v.trim())) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        endedQuote = true;
      } else field += c;
    } else if (c === '"') {
      if (field || endedQuote)
        throw new Error('Neispravan CSV: navodnici moraju početi na početku polja.');
      quoted = true;
    } else if (c === ',') finishField();
    else if (c === '\n' || c === '\r') {
      finishRow();
      if (c === '\r' && text[i + 1] === '\n') i++;
    } else {
      if (endedQuote) throw new Error('Neispravan CSV: znak posle zatvorenih navodnika.');
      field += c;
    }
  }
  if (quoted) throw new Error('Neispravan CSV: nezatvoreni navodnici.');
  if (field || row.length) finishRow();
  const header = rows.shift()?.map((v) =>
    v
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase(),
  );
  if (
    !header ||
    header.length !== columns.length ||
    new Set(header).size !== columns.length ||
    columns.some((c) => !header.includes(c))
  )
    throw new Error(
      'CSV mora imati kolone: code, name, type, serialNumber, heightU, weightKg, allowedPurposes.',
    );
  if (!rows.length || rows.length > 100) throw new Error('Uvoz podržava 1–100 redova.');
  return rows.map((cells, index) => {
    if (cells.length !== header.length) throw new Error(`Red ${index + 2}: pogrešan broj kolona.`);
    const values = Object.fromEntries(header.map((h, i) => [h, cells[i]?.trim() ?? '']));
    const result = schema.safeParse({
      code: values.code,
      name: values.name,
      type: values.type,
      serialNumber: values.serialnumber || null,
      heightU: values.heightu ? Number(values.heightu) : Number.NaN,
      weightKg: values.weightkg ? Number(values.weightkg) : null,
      allowedPurposes: values.allowedpurposes?.split(';').map((v) => v.trim()),
    });
    if (!result.success)
      throw new Error(
        `Red ${index + 2}: ${result.error.issues[0]?.path.join('.')} — ${result.error.issues[0]?.message}`,
      );
    return result.data;
  });
}
