import { Prisma } from '@prisma/client';
import { prisma } from '../../../infrastructure/prisma.js';
import { validateQuestion, type QuestionDraft, type QuestionPort, type QuestionFilter } from '../domain/index.js';

const revisionData=(input:QuestionDraft,actorId:string)=>({
 type:input.type,prompt:input.prompt.trim(),helperText:input.helperText?.trim()||null,topic:input.topic.trim(),difficulty:input.difficulty,
 defaultPoints:input.points, optionsJson:input.options?input.options as Prisma.InputJsonValue:Prisma.JsonNull,
 gradingKeyJson:input.correctOptionIds?{correctOptionIds:input.correctOptionIds,scoringMode:'ALL_OR_NOTHING'}:Prisma.JsonNull,
 rubricJson:input.rubric?(input.rubric as Prisma.InputJsonValue):Prisma.JsonNull,createdByAdminId:actorId,
});
const draftFromRevision=(question:{subjectId:string},revision:{type:string;prompt:string;helperText:string|null;topic:string;difficulty:number;defaultPoints:unknown;optionsJson:Prisma.JsonValue;gradingKeyJson:Prisma.JsonValue;rubricJson:Prisma.JsonValue}):QuestionDraft=>({
 subjectId:question.subjectId,type:revision.type as QuestionDraft['type'],prompt:revision.prompt,topic:revision.topic,difficulty:revision.difficulty,points:Number(revision.defaultPoints),
 ...(revision.helperText?{helperText:revision.helperText}:{}),
 ...(Array.isArray(revision.optionsJson)?{options:revision.optionsJson as QuestionDraft['options']}:{}),
 ...((revision.gradingKeyJson&&typeof revision.gradingKeyJson==='object'&&!Array.isArray(revision.gradingKeyJson)&&(revision.gradingKeyJson as {correctOptionIds?:string[]}).correctOptionIds)?{correctOptionIds:(revision.gradingKeyJson as {correctOptionIds:string[]}).correctOptionIds}:{}),
 ...(revision.rubricJson&&typeof revision.rubricJson==='object'&&!Array.isArray(revision.rubricJson)?{rubric:revision.rubricJson as QuestionDraft['rubric']}:{}),
});

export class PrismaQuestionPort implements QuestionPort {
 async list(filter:QuestionFilter){
  const where:Prisma.QuestionWhereInput={}; if(filter.subjectId)where.subjectId=filter.subjectId; if(filter.status)where.status=filter.status;
  if(filter.type||filter.topic||filter.search||filter.difficulty)where.revisions={some:{...(filter.type?{type:filter.type}:{}),...(filter.topic?{topic:{contains:filter.topic,mode:'insensitive'}}:{}),...(filter.search?{OR:[{prompt:{contains:filter.search,mode:'insensitive'}},{topic:{contains:filter.search,mode:'insensitive'}}]}:{}),...(filter.difficulty?{difficulty:filter.difficulty}:{})}};
  const rows=await prisma.question.findMany({where,include:{subject:true,revisions:{orderBy:{revisionNumber:'desc'},take:2}},orderBy:{updatedAt:'desc'}});
  return rows.map(row=>({...row,hasDraftRevision:row.revisions.some(revision=>!revision.publishedAt),effectivePublishedRevisionId:row.currentRevisionId}));
 }
 async get(id:string){const row=await prisma.question.findUnique({where:{id},include:{subject:true,revisions:{orderBy:{revisionNumber:'desc'}}}});return row?{...row,hasDraftRevision:row.revisions.some(revision=>!revision.publishedAt),effectivePublishedRevisionId:row.currentRevisionId}:null;}
 async create(actorId:string,input:QuestionDraft){const errors=validateQuestion(input);if(errors.length)throw new Error(errors.join(' '));return prisma.$transaction(async db=>{const question=await db.question.create({data:{subjectId:input.subjectId,createdByAdminId:actorId,revisions:{create:{revisionNumber:1,...revisionData(input,actorId)}}},include:{revisions:true}});await db.auditEvent.create({data:{actorAdminId:actorId,action:'QUESTION_CREATED',entityType:'Question',entityId:question.id}});return question;});}
 async saveDraft(actorId:string,id:string,input:QuestionDraft){const errors=validateQuestion(input);if(errors.length)throw new Error(errors.join(' '));return prisma.$transaction(async db=>{const question=await db.question.findUniqueOrThrow({where:{id},include:{revisions:{orderBy:{revisionNumber:'desc'}}}});const latest=question.revisions[0];if(!latest)throw new Error('Question has no revision.');if(question.status==='ARCHIVED')throw new Error('Archived questions cannot be edited.');if(latest.publishedAt){const revision=await db.questionRevision.create({data:{questionId:id,revisionNumber:latest.revisionNumber+1,...revisionData(input,actorId)}});await db.auditEvent.create({data:{actorAdminId:actorId,action:'QUESTION_DRAFT_CREATED',entityType:'Question',entityId:id,metadataJson:{revisionNumber:revision.revisionNumber}}});return revision;}return db.questionRevision.update({where:{id:latest.id},data:revisionData(input,actorId)});});}
 async publish(actorId:string,id:string){return prisma.$transaction(async db=>{const question=await db.question.findUniqueOrThrow({where:{id},include:{revisions:{orderBy:{revisionNumber:'desc'}}}});if(question.status==='ARCHIVED')throw new Error('Archived questions cannot be published.');const revision=question.revisions.find(item=>!item.publishedAt)??question.revisions[0];if(!revision)throw new Error('Question has no revision.');const errors=validateQuestion(draftFromRevision(question,revision),true);if(errors.length)throw new Error(errors.join(' '));const now=new Date();await db.questionRevision.update({where:{id:revision.id},data:{publishedAt:now}});const result=await db.question.update({where:{id},data:{status:'PUBLISHED',currentRevisionId:revision.id,archivedAt:null}});await db.auditEvent.create({data:{actorAdminId:actorId,action:'QUESTION_PUBLISHED',entityType:'Question',entityId:id,metadataJson:{revisionNumber:revision.revisionNumber}}});return result;});}
 async archive(actorId:string,id:string){await prisma.$transaction(async db=>{await db.question.update({where:{id},data:{status:'ARCHIVED',archivedAt:new Date()}});await db.auditEvent.create({data:{actorAdminId:actorId,action:'QUESTION_ARCHIVED',entityType:'Question',entityId:id}});});}
 async history(id:string){return prisma.questionRevision.findMany({where:{questionId:id},orderBy:{revisionNumber:'desc'}});}
}
