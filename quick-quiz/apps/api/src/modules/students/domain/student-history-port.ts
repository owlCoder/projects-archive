export type StudentAttemptHistory = {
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
  questions: Array<{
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
  }>;
  events: Array<{ id: string; type: string; severity: string; receivedAt: string }>;
};

export type StudentHistory = {
  id: string;
  indexDisplay: string;
  firstName: string | null;
  lastName: string | null;
  createdAt: string;
  subjects: Array<{ id: string; code: string; name: string; active: boolean }>;
  attempts: StudentAttemptHistory[];
};

export interface StudentHistoryPort {
  get(studentId: string): Promise<StudentHistory | null>;
}
