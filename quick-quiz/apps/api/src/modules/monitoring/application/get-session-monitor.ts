import type { SessionMonitorPort } from '../domain/session-monitor-port.js';

export class GetSessionMonitor {
  constructor(private readonly port: SessionMonitorPort) {}
  execute(sessionId: string) { return this.port.get(sessionId); }
}
