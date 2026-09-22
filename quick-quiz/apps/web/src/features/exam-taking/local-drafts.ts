export type LocalAnswerDraft = {
  answer: Record<string, unknown>;
  clientRevision: number;
  pending: boolean;
};

const key = (attemptId: string, questionId: string) => `qq:draft:${attemptId}:${questionId}`;
const legacyKey = (attemptId: string, questionId: string) => `qq:${attemptId}:${questionId}`;

const parse = (value: string | null): LocalAnswerDraft | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const object = parsed as Record<string, unknown>;
    if (object.answer && typeof object.answer === 'object' && !Array.isArray(object.answer) && typeof object.clientRevision === 'number') {
      return {
        answer: object.answer as Record<string, unknown>,
        clientRevision: object.clientRevision,
        pending: object.pending !== false,
      };
    }
    // Backwards compatibility with the first MVP draft shape, which stored only the answer object.
    return { answer: object, clientRevision: Date.now(), pending: true };
  } catch {
    return null;
  }
};

export function readLocalDraft(attemptId: string, questionId: string): LocalAnswerDraft | null {
  const current = parse(localStorage.getItem(key(attemptId, questionId)));
  if (current) return current;
  const legacy = parse(localStorage.getItem(legacyKey(attemptId, questionId)));
  if (legacy) {
    localStorage.setItem(key(attemptId, questionId), JSON.stringify(legacy));
    localStorage.removeItem(legacyKey(attemptId, questionId));
  }
  return legacy;
}

export function writeLocalDraft(attemptId: string, questionId: string, answer: Record<string, unknown>, clientRevision = Date.now()) {
  const draft: LocalAnswerDraft = { answer, clientRevision, pending: true };
  localStorage.setItem(key(attemptId, questionId), JSON.stringify(draft));
  localStorage.removeItem(legacyKey(attemptId, questionId));
  return draft;
}

export function clearLocalDraft(attemptId: string, questionId: string, expectedRevision?: number) {
  const current = readLocalDraft(attemptId, questionId);
  if (expectedRevision !== undefined && current && current.clientRevision !== expectedRevision) return;
  localStorage.removeItem(key(attemptId, questionId));
  localStorage.removeItem(legacyKey(attemptId, questionId));
}

export function getPendingDrafts(attemptId: string, questionIds: string[]) {
  return questionIds.flatMap((questionId) => {
    const draft = readLocalDraft(attemptId, questionId);
    return draft?.pending ? [{ questionId, ...draft }] : [];
  });
}

export function clearAttemptDrafts(attemptId: string, questionIds: string[]) {
  for (const questionId of questionIds) clearLocalDraft(attemptId, questionId);
}
