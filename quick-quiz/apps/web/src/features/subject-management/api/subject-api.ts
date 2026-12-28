import { api } from '../../../shared/api/client.js';
import type { Subject } from '../../../shared/api/types.js';
export type SubjectInput = { code: string; name: string; description?: string; isActive?: boolean };
export const listSubjects = (search = '', status = '') => api<Subject[]>(`/api/v1/admin/subjects?${new URLSearchParams({ ...(search ? { search } : {}), ...(status ? { status } : {}) })}`);
export const getSubject = (id: string) => api<Subject>(`/api/v1/admin/subjects/${id}`);
export const createSubject = (input: SubjectInput) => api<Subject>('/api/v1/admin/subjects', { method: 'POST', body: JSON.stringify(input) });
export const updateSubject = (id: string, input: SubjectInput) => api<Subject>(`/api/v1/admin/subjects/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
export const archiveSubject = (id: string) => api<void>(`/api/v1/admin/subjects/${id}/archive`, { method: 'POST' });
