export function toUtcIso(value: string) {
  if (value.endsWith('Z')) return value;
  return `${value.length === 16 ? `${value}:00` : value}Z`;
}

export function numberOf(values: Record<string, string>, key: string) {
  return Number(values[key]);
}

export function optionalNumber(values: Record<string, string>, key: string) {
  return values[key]?.trim() ? Number(values[key]) : null;
}
