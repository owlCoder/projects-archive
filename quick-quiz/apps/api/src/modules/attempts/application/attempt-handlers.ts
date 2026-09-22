import type { AttemptPort } from '../domain/attempt-port.js';

export class DiscoverAvailableExams { constructor(private readonly port: AttemptPort) {} execute(index: string) { return this.port.discover(index); } }
export class ValidateExamAccess { constructor(private readonly port: AttemptPort) {} execute(input: Parameters<AttemptPort['validateAccess']>[0]) { return this.port.validateAccess(input); } }
export class StartAttempt { constructor(private readonly port: AttemptPort) {} execute(input: Parameters<AttemptPort['start']>[0]) { return this.port.start(input); } }
export class GetAttempt { constructor(private readonly port: AttemptPort) {} execute(id: string) { return this.port.get(id); } }
export class SaveAnswer { constructor(private readonly port: AttemptPort) {} execute(input: Parameters<AttemptPort['saveAnswer']>[0]) { return this.port.saveAnswer(input); } }
export class RecordAttemptEvent { constructor(private readonly port: AttemptPort) {} execute(input: Parameters<AttemptPort['recordEvent']>[0]) { return this.port.recordEvent(input); } }
export class HeartbeatAttempt { constructor(private readonly port: AttemptPort) {} execute(attemptId: string, token: string) { return this.port.heartbeat(attemptId, token); } }
export class SubmitAttempt { constructor(private readonly port: AttemptPort) {} execute(id: string) { return this.port.submit(id); } }
export class ExpireDueAttempts { constructor(private readonly port: AttemptPort) {} execute() { return this.port.expireDue(); } }
