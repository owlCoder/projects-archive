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
  if (!input.subjectId) errors.push('Izaberite predmet.');
  if (!input.templateVersionId) errors.push('Izaberite objavljenu verziju šablona.');
  if (!input.title.trim()) errors.push('Unesite naziv testa.');
  if (Number.isNaN(open.valueOf()) || Number.isNaN(close.valueOf()) || close <= open) errors.push('Vreme zatvaranja testa mora biti posle vremena otvaranja.');
  if (!Number.isInteger(input.attemptDurationSeconds) || input.attemptDurationSeconds <= 0) errors.push('Trajanje pokušaja mora biti pozitivan ceo broj sekundi.');
  if (!Number.isInteger(input.maxAttemptsPerStudent) || input.maxAttemptsPerStudent < 1) errors.push('Maksimalan broj pokušaja mora biti najmanje jedan.');
  if (input.rosterMode === 'SELECTED_STUDENTS' && !input.selectedStudentIds?.length) errors.push('Izaberite najmanje jednog studenta za ograničen pristup.');
  return errors;
}
