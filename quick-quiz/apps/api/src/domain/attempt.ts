export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED' | 'GRADED' | 'INVALIDATED';
export function finalizeStatus(status: AttemptStatus, now: Date, expiresAt: Date, manual: boolean): AttemptStatus {
  if (status !== 'IN_PROGRESS') return status;
  return manual && now < expiresAt ? 'SUBMITTED' : 'AUTO_SUBMITTED';
}
