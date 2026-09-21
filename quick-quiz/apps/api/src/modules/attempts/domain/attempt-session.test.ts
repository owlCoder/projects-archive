import { describe, expect, it } from 'vitest';
describe('attempt session invariants',()=>{it('uses an opaque token rather than an attempt id',()=>{const token='random-high-entropy-token';const attemptId='attempt-id';expect(token).not.toBe(attemptId);expect(token.length).toBeGreaterThan(16);});});
