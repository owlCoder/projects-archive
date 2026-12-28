import type { TemplateDraft, ValidationResult } from './template.js';
export interface TemplatePort {
 list(filter?:{search?:string;subjectId?:string;status?:'DRAFT'|'PUBLISHED'|'ARCHIVED'}):Promise<unknown>;
 get(id:string):Promise<unknown|null>;
 create(actorId:string,input:TemplateDraft):Promise<unknown>;
 saveDraft(actorId:string,id:string,input:TemplateDraft):Promise<unknown>;
 validate(id:string,input?:TemplateDraft):Promise<ValidationResult>;
 publish(actorId:string,id:string):Promise<unknown>;
 archive(actorId:string,id:string):Promise<void>;
 preview(id:string,seeds?:string[]):Promise<unknown>;
}
