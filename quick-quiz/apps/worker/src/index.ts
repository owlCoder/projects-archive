const parsedPollMs = Number(process.env.WORKER_POLL_MS ?? 20_000);
if (!Number.isFinite(parsedPollMs) || parsedPollMs < 1_000) throw new Error('WORKER_POLL_MS must be a finite duration of at least 1000ms.');
const pollMs = Math.min(parsedPollMs, 3_600_000);
const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:3001';
try { new URL(apiUrl); } catch { throw new Error('API_URL must be an absolute URL.'); }
const token = process.env.WORKER_TOKEN;
if (!token || token.length < 16) throw new Error('WORKER_TOKEN must be configured with at least 16 characters.');
const workerToken = token;
let stopping = false;
async function tick() {
  const response = await fetch(`${apiUrl}/api/v1/internal/expire-due`, { method: 'POST', headers: { 'x-worker-token': workerToken } });
  if (!response.ok) throw new Error(`Expiry tick failed (${response.status}).`);
  const body = await response.json() as { expired: number };
  if (body.expired) console.info(`Quick Quiz expiry worker finalized ${body.expired} attempt(s).`);
}
async function run() { while (!stopping) { try { await tick(); } catch (error) { console.error(error instanceof Error ? error.message : 'Expiry tick failed.'); } await new Promise((resolve) => setTimeout(resolve, pollMs)); } }
process.on('SIGTERM', () => { stopping = true; }); process.on('SIGINT', () => { stopping = true; });
console.info(`Quick Quiz expiry worker started (every ${pollMs}ms).`);
void run();
