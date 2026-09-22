export type AttemptAnswer = Record<string, unknown>;
export type AttemptEvent = { type: string; occurredAtClient?: string; metadata?: Record<string, unknown> };
export type StartAttemptInput = { sessionId: string; index: string; firstName?: string; lastName?: string; passcode?: string };
export interface AttemptPort {
  discover(index: string): Promise<unknown>;
  validateAccess(input: StartAttemptInput): Promise<unknown>;
  start(input: StartAttemptInput): Promise<unknown>;
  get(attemptId: string): Promise<unknown | null>;
  authorize(attemptId: string, token: string): Promise<boolean>;
  saveAnswer(input: { attemptId: string; questionId: string; clientRevision: number; answer: AttemptAnswer }): Promise<unknown>;
  recordEvent(input: { attemptId: string; event: AttemptEvent }): Promise<unknown>;
  heartbeat(attemptId: string, token: string): Promise<{ receivedAt: string }>;
  submit(attemptId: string): Promise<unknown | null>;
  getResult(attemptId: string, token: string): Promise<unknown | null>;
  expireDue(): Promise<number>;
}
