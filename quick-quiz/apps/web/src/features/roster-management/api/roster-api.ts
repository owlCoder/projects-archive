import { api } from '../../../shared/api/client.js';
import type { CsvRow, RosterEntry } from '../../../shared/api/types.js';
export const listRoster = (subjectId: string) => api<RosterEntry[]>(`/api/v1/admin/subjects/${subjectId}/roster`);
export const addEnrollment = (subjectId: string, studentId: string) => api(`/api/v1/admin/subjects/${subjectId}/roster/${studentId}`, { method: 'POST' });
export const removeEnrollment = (subjectId: string, studentId: string) => api<void>(`/api/v1/admin/subjects/${subjectId}/roster/${studentId}`, { method: 'DELETE' });
export const previewCsv = (subjectId: string, csv: string) => api<CsvRow[]>(`/api/v1/admin/subjects/${subjectId}/roster/csv/preview`, { method: 'POST', body: JSON.stringify({ csv }) });
export const confirmCsv = (subjectId: string, rows: CsvRow[]) => api<{ enrolled: number; already: number; invalid: number }>(`/api/v1/admin/subjects/${subjectId}/roster/csv/confirm`, { method: 'POST', body: JSON.stringify({ rows }) });
