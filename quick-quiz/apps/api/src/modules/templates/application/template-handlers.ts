import type { TemplateDraft, TemplatePort } from '../domain/index.js';
export class ListTemplates{constructor(private readonly port:TemplatePort){}execute(filter?:Parameters<TemplatePort['list']>[0]){return this.port.list(filter);}}
export class GetTemplate{constructor(private readonly port:TemplatePort){}execute(id:string){return this.port.get(id);}}
export class CreateTemplate{constructor(private readonly port:TemplatePort){}execute(actorId:string,input:TemplateDraft){return this.port.create(actorId,input);}}
export class SaveTemplateDraft{constructor(private readonly port:TemplatePort){}execute(actorId:string,id:string,input:TemplateDraft){return this.port.saveDraft(actorId,id,input);}}
export class ValidateTemplate{constructor(private readonly port:TemplatePort){}execute(id:string,input?:TemplateDraft){return this.port.validate(id,input);}}
export class PublishTemplate{constructor(private readonly port:TemplatePort){}execute(actorId:string,id:string){return this.port.publish(actorId,id);}}
export class ArchiveTemplate{constructor(private readonly port:TemplatePort){}execute(actorId:string,id:string){return this.port.archive(actorId,id);}}
export class PreviewTemplate{constructor(private readonly port:TemplatePort){}execute(id:string,seeds?:string[]){return this.port.preview(id,seeds);}}
