import type { SessionDraft, SessionPort } from '../domain/index.js';
export class ListSessions{constructor(private readonly port:SessionPort){}execute(filter?:Parameters<SessionPort['list']>[0]){return this.port.list(filter);}}
export class GetSession{constructor(private readonly port:SessionPort){}execute(id:string){return this.port.get(id);}}
export class CreateSession{constructor(private readonly port:SessionPort){}execute(actorId:string,input:SessionDraft){return this.port.create(actorId,input);}}
export class SaveSessionDraft{constructor(private readonly port:SessionPort){}execute(actorId:string,id:string,input:SessionDraft){return this.port.saveDraft(actorId,id,input);}}
export class ScheduleSession{constructor(private readonly port:SessionPort){}execute(actorId:string,id:string){return this.port.schedule(actorId,id);}}
export class RotateSessionPasscode{constructor(private readonly port:SessionPort){}execute(actorId:string,id:string){return this.port.rotatePasscode(actorId,id);}}
export class ArchiveSession{constructor(private readonly port:SessionPort){}execute(actorId:string,id:string){return this.port.archive(actorId,id);}}
