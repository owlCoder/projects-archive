const pollMs = Number(process.env.WORKER_POLL_MS ?? 20_000);
const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:3001';
const token = process.env.WORKER_TOKEN;
let stopping = false;
async function tick() {
  if (!token) throw new Error('WORKER_TOKEN must be configured.');
  const response = await fetch(`${apiUrl}/api/v1/internal/expire-due`, { method: 'POST', headers: { 'x-worker-token': token } });
  if (!response.ok) throw new Error(`Expiry tick failed (${response.status}).`);
  const body = await response.json() as { expired: number };
  if (body.expired) console.info(`Quick Quiz expiry worker finalized ${body.expired} attempt(s).`);
}
async function run() { while (!stopping) { try { await tick(); } catch (error) { console.error(error instanceof Error ? error.message : 'Expiry tick failed.'); } await new Promise((resolve) => setTimeout(resolve, pollMs)); } }
process.on('SIGTERM', () => { stopping = true; }); process.on('SIGINT', () => { stopping = true; });
console.info(`Quick Quiz expiry worker started (every ${pollMs}ms).`);
void run();
