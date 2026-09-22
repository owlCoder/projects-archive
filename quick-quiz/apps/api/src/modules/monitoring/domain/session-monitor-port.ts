export type MonitorStudent = {
  studentId: string;
  indexDisplay: string;
  firstName: string | null;
  lastName: string | null;
  attemptId: string | null;
  attemptStatus: string | null;
  startedAt: string | null;
  submittedAt: string | null;
  lastHeartbeatAt: string | null;
  heartbeat: 'RECENT' | 'STALE' | 'UNKNOWN';
  signalCount: number;
};

export type SessionMonitor = {
  session: { id: string; title: string; status: string; subject: { code: string; name: string } };
  summary: { eligible: number; started: number; active: number; submitted: number; expired: number; signals: number };
  students: MonitorStudent[];
};

export interface SessionMonitorPort {
  get(sessionId: string): Promise<SessionMonitor | null>;
}
