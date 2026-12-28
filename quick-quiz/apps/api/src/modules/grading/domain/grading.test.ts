import { describe, expect, it } from 'vitest';
import { aggregateScore, scoreSnapshotChoice } from './grading.js';

describe('immutable snapshot grading', () => {
  it('awards full points only for an exact single-choice selection', () => {
    expect(scoreSnapshotChoice({ selectedOptionId: 'b' }, { correctOptionIds: ['b'] }, 3)).toBe(3);
    expect(scoreSnapshotChoice({ selectedOptionId: 'a' }, { correctOptionIds: ['b'] }, 3)).toBe(0);
  });

  it('uses all-or-nothing equality for multiple choice', () => {
    const key = { correctOptionIds: ['a', 'c'] };
    expect(scoreSnapshotChoice({ selectedOptionIds: ['c', 'a'] }, key, 4)).toBe(4);
    expect(scoreSnapshotChoice({ selectedOptionIds: ['a'] }, key, 4)).toBe(0);
    expect(scoreSnapshotChoice({ selectedOptionIds: ['a', 'c', 'd'] }, key, 4)).toBe(0);
  });

  it('does not produce an official aggregate while a review is unresolved', () => {
    expect(aggregateScore([{ finalScore: 2 }, { finalScore: null }])).toBeNull();
    expect(aggregateScore([{ finalScore: 2 }, { finalScore: 3 }])).toBe(5);
  });
});
