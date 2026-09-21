export type RosterMode = 'ALL_ACTIVE_ENROLLMENTS' | 'SELECTED_STUDENTS';
export type ReleaseMode = 'HIDDEN' | 'SCORE_ONLY' | 'FULL_REVIEW';
export type SessionStatus = 'DRAFT' | 'SCHEDULED' | 'OPEN' | 'CLOSED' | 'ARCHIVED';
export type SessionDraft = {
  subjectId: string;
  templateVersionId: string;
  title: string;
  opensAt: string;
  closesAt: string;
  attemptDurationSeconds: number;
  maxAttemptsPerStudent: number;
  passcodeEnabled: boolean;
  rosterMode: RosterMode;
  selectedStudentIds?: string[];
  resultReleaseMode: ReleaseMode;
  antiCheatPolicy?: Record<string, unknown>;
};

export function validateSession(input: SessionDraft) {
  const errors: string[] = [];
  const open = new Date(input.opensAt);
  const close = new Date(input.closesAt);
  if (!input.subjectId) errors.push('Subject is required.');
  if (!input.templateVersionId) errors.push('A published template version is required.');
  if (!input.title.trim()) errors.push('Session title is required.');
  if (Number.isNaN(open.valueOf()) || Number.isNaN(close.valueOf()) || close <= open) errors.push('Session close time must be after open time.');
  if (!Number.isInteger(input.attemptDurationSeconds) || input.attemptDurationSeconds <= 0) errors.push('Attempt duration must be a positive whole number of seconds.');
  if (!Number.isInteger(input.maxAttemptsPerStudent) || input.maxAttemptsPerStudent < 1) errors.push('Maximum attempts must be at least one.');
  if (input.rosterMode === 'SELECTED_STUDENTS' && !input.selectedStudentIds?.length) errors.push('Select at least one eligible student.');
  return errors;
}
