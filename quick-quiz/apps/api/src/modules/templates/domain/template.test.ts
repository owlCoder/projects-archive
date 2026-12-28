import { describe, expect, it } from 'vitest';
import { assignRules, selectVariant, validateTemplateRules, type Candidate } from './template.js';

const candidate = (id: string, topic: string): Candidate => ({ questionId: id, revisionId: `r-${id}`, topic, type: 'SINGLE_CHOICE', difficulty: 2, tags: [], points: 2, prompt: id });

describe('template selection', () => {
  it('finds a unique set across overlapping rules', () => {
    const candidates = [candidate('a', 'Identity'), candidate('b', 'Identity'), candidate('c', 'Access')];
    const result = assignRules([{ orderIndex: 0, count: 1, pointsEach: 2, topicFilter: 'Identity' }, { orderIndex: 1, count: 1, pointsEach: 2 }], candidates);
    expect(result).toHaveLength(2);
    expect(new Set(result?.map((item) => item.questionId)).size).toBe(2);
  });

  it('reports impossible overlapping rules', () => {
    const result = validateTemplateRules({ subjectId: 's', name: 'Test', shuffleQuestions: true, shuffleOptions: true, rules: [{ orderIndex: 0, count: 1, pointsEach: 2, topicFilter: 'Identity' }, { orderIndex: 1, count: 1, pointsEach: 2, topicFilter: 'Identity' }] }, [candidate('a', 'Identity')]);
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toMatch(/jedinstven|zahteva/i);
  });

  it('uses the seed to select deterministic but different feasible variants', () => {
    const candidates = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => candidate(id, 'Identity'));
    const rules = [{ orderIndex: 0, count: 2, pointsEach: 3, topicFilter: 'Identity' }];
    const first = selectVariant(rules, candidates, 'variant-a');
    const repeated = selectVariant(rules, candidates, 'variant-a');
    const second = selectVariant(rules, candidates, 'variant-b');
    expect(first?.[0]?.candidates.map((item) => item.questionId)).toEqual(repeated?.[0]?.candidates.map((item) => item.questionId));
    expect(first?.[0]?.candidates.map((item) => item.questionId)).not.toEqual(second?.[0]?.candidates.map((item) => item.questionId));
  });

  it('validates rule ranges and totals from template points', () => {
    const result = validateTemplateRules({ subjectId: 's', name: 'Test', shuffleQuestions: true, shuffleOptions: true, rules: [{ orderIndex: 0, count: 2, pointsEach: 3, difficultyMin: 3, difficultyMax: 1 }] }, [candidate('a', 'Identity'), candidate('b', 'Identity')]);
    expect(result.valid).toBe(false);
    expect(result.maxScore).toBe(6);
    expect(result.errors.join(' ')).toMatch(/opseg težine/i);
  });
});
