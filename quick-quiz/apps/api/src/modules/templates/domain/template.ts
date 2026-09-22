import { seededOrder } from '../../../domain/randomization.js';

export type TemplateQuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'SHORT_TEXT' | 'LONG_TEXT';
export type TemplateRule = {
  orderIndex: number;
  count: number;
  pointsEach: number;
  topicFilter?: string;
  questionTypes?: TemplateQuestionType[] | undefined;
  difficultyMin?: number;
  difficultyMax?: number;
  requiredTags?: string[];
  excludedTags?: string[];
};
export type TemplateDraft = {
  subjectId: string;
  name: string;
  description?: string;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  rules: TemplateRule[];
};
export type Candidate = {
  questionId: string;
  revisionId: string;
  topic: string;
  type: TemplateQuestionType;
  difficulty: number;
  tags: string[];
  points: number;
  prompt: string;
};
export type ValidationResult = {
  valid: boolean;
  questionCount: number;
  maxScore: number;
  candidateCounts: Record<number, number>;
  errors: string[];
  warnings: string[];
};
export type RuleSelection = { rule: TemplateRule; candidates: Candidate[] };

export function matchesRule(candidate: Candidate, rule: TemplateRule) {
  return (!rule.topicFilter || candidate.topic.toLocaleLowerCase() === rule.topicFilter.trim().toLocaleLowerCase())
    && (!rule.questionTypes?.length || rule.questionTypes.includes(candidate.type))
    && (rule.difficultyMin === undefined || candidate.difficulty >= rule.difficultyMin)
    && (rule.difficultyMax === undefined || candidate.difficulty <= rule.difficultyMax)
    && (!rule.requiredTags?.some((tag) => !candidate.tags.includes(tag)))
    && (!rule.excludedTags?.some((tag) => candidate.tags.includes(tag)));
}

export function selectVariant(rules: TemplateRule[], candidates: Candidate[], seed: string): RuleSelection[] | null {
  const entries = rules.map((rule, index) => ({
    index,
    rule,
    pool: seededOrder(candidates.filter((candidate) => matchesRule(candidate, rule)), `${seed}:rule:${rule.orderIndex}`),
  })).sort((left, right) => left.pool.length - right.pool.length || left.rule.orderIndex - right.rule.orderIndex);
  const used = new Set<string>();
  const result = new Map<number, Candidate[]>();

  function walk(position: number): boolean {
    if (position === entries.length) return true;
    const entry = entries[position]!;
    const picked: Candidate[] = [];

    function choose(start: number, remaining: number): boolean {
      if (remaining === 0) {
        result.set(entry.index, [...picked]);
        if (walk(position + 1)) return true;
        result.delete(entry.index);
        return false;
      }
      if (entry.pool.length - start < remaining) return false;
      for (let index = start; index < entry.pool.length; index += 1) {
        const candidate = entry.pool[index]!;
        if (used.has(candidate.questionId)) continue;
        used.add(candidate.questionId);
        picked.push(candidate);
        if (choose(index + 1, remaining - 1)) return true;
        picked.pop();
        used.delete(candidate.questionId);
      }
      return false;
    }

    return choose(0, entry.rule.count);
  }

  if (!walk(0)) return null;
  return rules.map((rule, index) => ({ rule, candidates: result.get(index) ?? [] }));
}

export function assignRules(rules: TemplateRule[], candidates: Candidate[]): Candidate[] | null {
  const selections = selectVariant(rules, candidates, 'feasibility');
  return selections ? selections.flatMap((selection) => selection.candidates) : null;
}

export function validateTemplateRules(draft: TemplateDraft, candidates: Candidate[]): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const candidateCounts: Record<number, number> = {};
  let maxScore = 0;

  if (!draft.subjectId) errors.push('Izaberite predmet.');
  if (!draft.name.trim()) errors.push('Unesite naziv šablona.');
  if (!draft.rules.length) errors.push('Dodajte najmanje jedno pravilo izbora.');

  const seenOrder = new Set<number>();
  for (const rule of draft.rules) {
    const pool = candidates.filter((candidate) => matchesRule(candidate, rule));
    candidateCounts[rule.orderIndex] = pool.length;
    maxScore += Math.max(0, rule.count) * Math.max(0, rule.pointsEach);
    if (seenOrder.has(rule.orderIndex)) errors.push(`Redosled pravila ${rule.orderIndex + 1} je dupliran.`);
    seenOrder.add(rule.orderIndex);
    if (!Number.isInteger(rule.count) || rule.count < 1) errors.push(`Broj pitanja u pravilu ${rule.orderIndex + 1} mora biti pozitivan ceo broj.`);
    if (!(rule.pointsEach > 0)) errors.push(`Broj poena u pravilu ${rule.orderIndex + 1} mora biti veći od nule.`);
    if (rule.difficultyMin !== undefined && (rule.difficultyMin < 1 || rule.difficultyMin > 3)) errors.push(`Minimalna težina u pravilu ${rule.orderIndex + 1} mora biti od 1 do 3.`);
    if (rule.difficultyMax !== undefined && (rule.difficultyMax < 1 || rule.difficultyMax > 3)) errors.push(`Maksimalna težina u pravilu ${rule.orderIndex + 1} mora biti od 1 do 3.`);
    if (rule.difficultyMin !== undefined && rule.difficultyMax !== undefined && rule.difficultyMin > rule.difficultyMax) errors.push(`Opseg težine u pravilu ${rule.orderIndex + 1} nije ispravan.`);
    if (pool.length < rule.count) errors.push(`Pravilo ${rule.orderIndex + 1} ima ${pool.length} dostupnih pitanja, a zahteva ${rule.count}.`);
  }

  if (draft.rules.some((rule) => rule.count > 0) && candidates.length === 0) errors.push('Za ovaj predmet nema objavljenih pitanja.');
  if (!errors.length && !selectVariant(draft.rules, candidates, 'feasibility')) errors.push('Pravila se preklapaju tako da nije moguće izabrati jedinstven skup pitanja.');

  const questionCount = draft.rules.reduce((sum, rule) => sum + Math.max(0, rule.count), 0);
  return { valid: errors.length === 0, questionCount, maxScore, candidateCounts, errors, warnings };
}
