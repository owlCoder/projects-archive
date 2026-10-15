import { describe, it, expect } from 'vitest';
import { parseAssetCsv, sampleCsv } from './csv';

describe('Equipment import', () => {
  it('parses explicit units and optional serial/mass', () => {
    const result = parseAssetCsv(sampleCsv);
    expect(result[0]?.heightU).toBe(4);
    expect(result[0]?.allowedPurposes).toEqual(['IT', 'Mixed']);
    expect(parseAssetCsv(sampleCsv.replace('SN-001,4,120', ' ,4,'))[0]?.weightKg).toBeNull();
  });
  it('preserves quoted commas and escaped quotes', () => {
    const data = sampleCsv.replace('Compute server', '"GPU, ""special"" server"');
    expect(parseAssetCsv(data)[0]?.name).toBe('GPU, "special" server');
  });
  it('rejects broken quotes, wrong columns and invalid rows', () => {
    expect(() => parseAssetCsv(sampleCsv + '"broken')).toThrow();
    expect(() => parseAssetCsv(sampleCsv.replace('heightU', 'height'))).toThrow();
    expect(() => parseAssetCsv(sampleCsv.replace(',4,120,', ',0,120,'))).toThrow();
  });
  it('bounds the batch and rejects empty input', () => {
    expect(() => parseAssetCsv(sampleCsv.split('\n')[0] ?? '')).toThrow();
    const row = sampleCsv.split('\n')[1];
    expect(() =>
      parseAssetCsv((sampleCsv.split('\n')[0] ?? '') + '\n' + Array(101).fill(row).join('\n')),
    ).toThrow();
  });
});
