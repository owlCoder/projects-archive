export type ChoiceKey = { correctOptionIds: string[]; scoringMode?: 'ALL_OR_NOTHING' | 'PARTIAL_WITH_PENALTY' };
export function scoreChoice(selected: string[], key: ChoiceKey, maxPoints: number): number {
  const correct = new Set(key.correctOptionIds); const chosen = new Set(selected);
  if (key.scoringMode !== 'PARTIAL_WITH_PENALTY') return chosen.size === correct.size && [...chosen].every((id) => correct.has(id)) ? maxPoints : 0;
  const hits = [...chosen].filter((id) => correct.has(id)).length;
  const misses = [...chosen].filter((id) => !correct.has(id)).length;
  return Math.max(0, Math.min(maxPoints, (hits / correct.size - misses / Math.max(1, correct.size)) * maxPoints));
}
