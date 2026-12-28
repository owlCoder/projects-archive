import { api } from '../../../shared/api/client.js';

export type QuestionImportRow = {
  row: number;
  status: 'READY' | 'INVALID';
  messages: string[];
  preview: { type: string; prompt: string; topic: string; difficulty: number; points: number };
};
export type QuestionImportPreview = {
  rows: QuestionImportRow[];
  summary: { total: number; ready: number; invalid: number };
};

export const previewQuestionImport = (subjectId: string, json: string) => api<QuestionImportPreview>('/api/v1/admin/questions/import/preview', { method: 'POST', body: JSON.stringify({ subjectId, json }) });
export const confirmQuestionImport = (subjectId: string, json: string, publish: boolean) => api<{ imported: number; published: number; questionIds: string[] }>('/api/v1/admin/questions/import/confirm', { method: 'POST', body: JSON.stringify({ subjectId, json, publish }) });
