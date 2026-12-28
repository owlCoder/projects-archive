import { describe, expect, it } from 'vitest';
import { validateQuestion } from './question.js';

const choice = {
  subjectId: 'subject',
  type: 'SINGLE_CHOICE' as const,
  prompt: 'Prompt',
  topic: 'Access',
  difficulty: 2,
  points: 2,
  options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
  correctOptionIds: ['a'],
};

describe('question validation', () => {
  it('requires exactly one single-choice key', () => {
    expect(validateQuestion({ ...choice, correctOptionIds: [] })[0]).toContain('tačno jednu');
  });

  it('requires a rubric for published text', () => {
    expect(validateQuestion({ subjectId: 'subject', type: 'SHORT_TEXT', prompt: 'Prompt', topic: 'Access', difficulty: 2, points: 2 }, true)[0]).toContain('kriterijum ocenjivanja');
  });

  it('accepts stable opaque option ids', () => {
    expect(validateQuestion(choice)).toEqual([]);
  });

  it('rejects invalid difficulty and points', () => {
    expect(validateQuestion({ ...choice, difficulty: 4, points: 0 })).toEqual(expect.arrayContaining([
      'Težina mora biti 1, 2 ili 3.',
      'Broj poena mora biti veći od nule.',
    ]));
  });
});

it('rejects duplicate option identity and unknown grading keys', () => {
  expect(validateQuestion({
    ...choice,
    options: [{ id: 'a', text: 'Same' }, { id: 'a', text: 'Same' }],
    correctOptionIds: ['missing'],
  })).toEqual(expect.arrayContaining([
    'Identifikatori ponuđenih odgovora moraju biti jedinstveni.',
    'Tekstovi ponuđenih odgovora moraju biti jedinstveni.',
    'Ključ ocenjivanja mora da upućuje na postojeće ponuđene odgovore.',
  ]));
});
