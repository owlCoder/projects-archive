/** Deterministic xorshift PRNG used only to order already-authorized question data. */
export function seededOrder<T>(items: readonly T[], seed: string): T[] {
  let state = [...seed].reduce((hash, character) => ((hash * 31) ^ character.charCodeAt(0)) >>> 0, 2166136261) || 1;
  const next = () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return state >>> 0; };
  const output = [...items];
  for (let index = output.length - 1; index > 0; index -= 1) { const swap = next() % (index + 1); [output[index], output[swap]] = [output[swap]!, output[index]!]; }
  return output;
}
