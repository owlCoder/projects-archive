import { api } from '../../../shared/api/client.js';
import type { Student } from '../../../shared/api/types.js';
export type StudentInput = { index: string; firstName?: string; lastName?: string };
export const listStudents = (search = '', subjectId = '') => api<Student[]>(`/api/v1/admin/students?${new URLSearchParams({ ...(search ? { search } : {}), ...(subjectId ? { subjectId } : {}) })}`);
export const getStudent = (id: string) => api<Student>(`/api/v1/admin/students/${id}`);
export const createStudent = (input: StudentInput) => api<Student>('/api/v1/admin/students', { method: 'POST', body: JSON.stringify(input) });
export const updateStudent = (id: string, input: StudentInput) => api<Student>(`/api/v1/admin/students/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
