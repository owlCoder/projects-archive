import { describe, expect, it, vi } from 'vitest';
import type { GradingPort } from '../domain/grading-port.js';
import { ReleaseResults, ResultReleaseError } from './grading-handlers.js';

function portWithRows(rows: unknown[]) {
  const releaseResults = vi.fn(async () => ({ released: true }));
  const port = {
    listSessionResults: vi.fn(async () => rows),
    releaseResults,
  } as unknown as GradingPort;
  return { port, releaseResults };
}

describe('result release policy', () => {
  it('rejects hidden results even when grading is complete', async () => {
    const { port, releaseResults } = portWithRows([{ status: 'SUBMITTED', gradingStatus: 'GRADED', session: { resultReleaseMode: 'HIDDEN' } }]);
    await expect(new ReleaseResults(port).execute('admin-1', 'session-1')).rejects.toMatchObject<ResultReleaseError>({ code: 'RESULTS_HIDDEN' });
    expect(releaseResults).not.toHaveBeenCalled();
  });

  it('rejects release while any non-invalidated attempt is unfinished', async () => {
    const { port, releaseResults } = portWithRows([
      { status: 'SUBMITTED', gradingStatus: 'GRADED', session: { resultReleaseMode: 'SCORE_ONLY' } },
      { status: 'IN_PROGRESS', gradingStatus: 'NOT_READY', session: { resultReleaseMode: 'SCORE_ONLY' } },
    ]);
    await expect(new ReleaseResults(port).execute('admin-1', 'session-1')).rejects.toMatchObject<ResultReleaseError>({ code: 'RESULTS_NOT_READY' });
    expect(releaseResults).not.toHaveBeenCalled();
  });

  it.each(['SCORE_ONLY', 'FULL_REVIEW'] as const)('releases completed %s results and ignores invalidated attempts', async (resultReleaseMode) => {
    const { port, releaseResults } = portWithRows([
      { status: 'INVALIDATED', gradingStatus: 'NOT_READY', session: { resultReleaseMode } },
      { status: 'SUBMITTED', gradingStatus: 'GRADED', session: { resultReleaseMode } },
      { status: 'AUTO_SUBMITTED', gradingStatus: 'AUTO_GRADED', session: { resultReleaseMode } },
    ]);
    await expect(new ReleaseResults(port).execute('admin-1', 'session-1')).resolves.toEqual({ released: true });
    expect(releaseResults).toHaveBeenCalledOnce();
    expect(releaseResults).toHaveBeenCalledWith('admin-1', 'session-1');
  });

  it('rejects release when there are no publishable attempts', async () => {
    const { port, releaseResults } = portWithRows([{ status: 'INVALIDATED', gradingStatus: 'GRADED', session: { resultReleaseMode: 'SCORE_ONLY' } }]);
    await expect(new ReleaseResults(port).execute('admin-1', 'session-1')).rejects.toMatchObject<ResultReleaseError>({ code: 'RESULTS_NOT_READY' });
    expect(releaseResults).not.toHaveBeenCalled();
  });
});
