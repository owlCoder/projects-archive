import { api } from '../../../shared/api/client.js';

export type StudentHistoryQuestion = {
  id: string;
  order: number;
  prompt: string;
  type: string;
  options: Array<{ id: string; text: string }>;
  answer: unknown;
  maxPoints: number;
  awardedPoints: number | null;
  reviewStatus: string | null;
  feedback: string | null;
};
export type StudentHistoryAttempt = {
  id: string;
  sessionId: string;
  sessionTitle: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  attemptNumber: number;
  status: string;
  gradingStatus: string;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  autoScore: number | null;
  manualScore: number | null;
  finalScore: number | null;
  questions: StudentHistoryQuestion[];
  events: Array<{ id: string; type: string; severity: string; receivedAt: string }>;
};
export type StudentHistory = {
  id: string;
  indexDisplay: string;
  firstName: string | null;
  lastName: string | null;
  createdAt: string;
  subjects: Array<{ id: string; code: string; name: string; active: boolean }>;
  attempts: StudentHistoryAttempt[];
};

export const getStudentHistory = (studentId: string) => api<StudentHistory>(`/api/v1/admin/students/${studentId}/history`);
