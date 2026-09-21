export function normalizeStudentIndex(value: string): string {
  const normalized = value.trim().toUpperCase().replace(/[\s_]+/g, '').replace(/–|—/g, '-');
  if (!/^[A-Z]{1,8}-?\d{1,6}\/?\d{2,4}$/.test(normalized)) throw new Error('Enter a valid student index.');
  return normalized.replace(/^([A-Z]+)(\d)/, '$1-$2');
}
