import argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { normalizeStudentIndex } from '../../../domain/student-index.js';
import { seededOrder } from '../../../domain/randomization.js';
import { finalizeStatus } from '../../../domain/attempt.js';
import { scoreChoice } from '../../../domain/scoring.js';
import { prisma } from '../../../infrastructure/prisma.js';
import type { AttemptPort, StartAttemptInput } from '../domain/attempt-port.js';
const object=(v:Prisma.JsonValue):Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const present=(a:{id:string;status:string;expiresAt:Date;questions:{id:string;orderIndex:number;maxPoints:Prisma.Decimal;presentationSnapshotJson:Prisma.JsonValue;answer:{answerJson:Prisma.JsonValue}|null}[]})=>({id:a.id,status:a.status,expiresAt:a.expiresAt.toISOString(),serverTime:new Date().toISOString(),questions:a.questions.map(q=>({...object(q.presentationSnapshotJson),id:q.id,order:q.orderIndex,maxPoints:Number(q.maxPoints),answer:q.answer?.answerJson??null}))});
const tokenHash=(token:string)=>createHash('sha256').update(token).digest('hex');
export class PrismaAttemptPort implements AttemptPort {
 async discover(index:string){const student=await prisma.student.findUnique({where:{indexCanonical:normalizeStudentIndex(index)}});if(!student)return {sessions:[],serverTime:new Date().toISOString()};const now=new Date();const sessions=await prisma.examSession.findMany({where:{opensAt:{lte:now},closesAt:{gte:now},subject:{students:{some:{studentId:student.id,isActive:true}}}},include:{subject:true}});return {sessions:sessions.map(s=>({id:s.id,subject:s.subject.code,title:s.title,durationMinutes:Math.round(s.attemptDurationSeconds/60),passcodeRequired:Boolean(s.passcodeHash),status:'OPEN'})),serverTime:new Date().toISOString()};}
 async validateAccess(input:StartAttemptInput){
  const normalized=normalizeStudentIndex(input.index); const now=new Date();
  const session=await prisma.examSession.findUnique({where:{id:input.sessionId}});
  const student=await prisma.student.findUnique({where:{indexCanonical:normalized}});
  if(!session||!student||session.opensAt>now||session.closesAt<now)throw new Error('Access could not be verified.');
  if(session.passcodeHash&&(!input.passcode||!await argon2.verify(session.passcodeHash,input.passcode)))throw new Error('Invalid passcode.');
  const enrolled=await prisma.enrollment.findUnique({where:{subjectId_studentId:{subjectId:session.subjectId,studentId:student.id}}});
  if(!enrolled?.isActive)throw new Error('You are not eligible for this session.');
  const existing=await prisma.attempt.findFirst({where:{examSessionId:session.id,studentId:student.id,attemptNumber:1}});
  if(existing?.status==='IN_PROGRESS'&&existing.expiresAt>now)return {allowed:true,decision:'RESUME_EXISTING',durationMinutes:Math.round(session.attemptDurationSeconds/60),disclosure:'Focus and visibility events are recorded as review signals.'};
  const attempts=await prisma.attempt.count({where:{examSessionId:session.id,studentId:student.id}});
  if(attempts>=session.maxAttemptsPerStudent)throw new Error('Attempt limit reached.');
  return {allowed:true,decision:'START_NEW',durationMinutes:Math.round(session.attemptDurationSeconds/60),disclosure:'Focus and visibility events are recorded as review signals.'};
 }
 async start(input:StartAttemptInput){
  const normalized=normalizeStudentIndex(input.index);
  if(input.passcode===undefined){ /* access is still enforced below; this branch only keeps the command transport-neutral */ }
  return prisma.$transaction(async db=>{
    const now=new Date();
    const session=await db.examSession.findUnique({where:{id:input.sessionId},include:{subject:{include:{questions:{where:{status:'PUBLISHED'},include:{revisions:{where:{publishedAt:{not:null}},orderBy:{revisionNumber:'desc'},take:1}}}}},candidateQuestions:true,templateVersion:{include:{rules:true}}}});
    const student=await db.student.findUnique({where:{indexCanonical:normalized}});
    if(!session||!student||session.opensAt>now||session.closesAt<now)throw new Error('Access could not be verified.');
    if(session.passcodeHash&&(!input.passcode||!await argon2.verify(session.passcodeHash,input.passcode)))throw new Error('Invalid passcode.');
    const enrolled=await db.enrollment.findUnique({where:{subjectId_studentId:{subjectId:session.subjectId,studentId:student.id}}});
    if(!enrolled?.isActive)throw new Error('You are not eligible for this session.');
    let existing=await db.attempt.findFirst({where:{examSessionId:session.id,studentId:student.id,attemptNumber:1},include:{questions:{include:{answer:true},orderBy:{orderIndex:'asc'}}}});
    if(existing?.status==='IN_PROGRESS'&&existing.expiresAt<=now){ existing=await db.attempt.update({where:{id:existing.id},data:{status:'AUTO_SUBMITTED',submittedAt:now},include:{questions:{include:{answer:true},orderBy:{orderIndex:'asc'}}}}); }
    if(existing?.status==='IN_PROGRESS'){
      const token=randomBytes(32).toString('base64url');
      await db.attemptSession.updateMany({where:{attemptId:existing.id,revokedAt:null},data:{revokedAt:now}});
      await db.attemptSession.create({data:{attemptId:existing.id,tokenHash:tokenHash(token),expiresAt:existing.expiresAt}});
      return {...present(existing),sessionToken:token};
    }
    const attempts=await db.attempt.count({where:{examSessionId:session.id,studentId:student.id}});
    if(attempts>=session.maxAttemptsPerStudent)throw new Error('Attempt limit reached.');
    const seed=randomBytes(24).toString('hex');
    const frozen=session.candidateQuestions.length?session.candidateQuestions.map(candidate=>({id:candidate.questionId,revisionId:candidate.revisionId,points:candidate.pointsEach,ruleOrderIndex:candidate.ruleOrderIndex})):session.subject.questions.filter(q=>q.revisions[0]).map(q=>({id:q.id,revisionId:q.revisions[0]!.id,points:q.revisions[0]!.defaultPoints,ruleOrderIndex:0}));
    const selected=seededOrder(frozen,seed).slice(0,session.templateVersion?.questionCount??10);
    if(!selected.length)throw new Error('No published questions are available.');
    const sourceById=new Map(session.subject.questions.map(q=>[q.id,q]));
    const nowExpires=new Date(Math.min(now.getTime()+session.attemptDurationSeconds*1000,session.closesAt.getTime()));
    const token=randomBytes(32).toString('base64url');
    try {
      const created=await db.attempt.create({data:{examSessionId:session.id,studentId:student.id,randomSeed:seed,startedAt:now,expiresAt:nowExpires,questions:{create:selected.map((candidate,orderIndex)=>{const q=sourceById.get(candidate.id);const r=q?.revisions.find(revision=>revision.id===candidate.revisionId)??q?.revisions[0];if(!q||!r)throw new Error('Scheduled question revision is unavailable.');return {orderIndex,sourceQuestionId:q.id,sourceRevisionId:r.id,maxPoints:candidate.points,presentationSnapshotJson:{type:r.type,prompt:r.prompt,helperText:r.helperText,options:Array.isArray(r.optionsJson)?seededOrder(r.optionsJson as {id:string;text:string}[],`${seed}:${q.id}`):[]},gradingSnapshotJson:{key:r.gradingKeyJson,rubric:r.rubricJson}}})}},include:{questions:{include:{answer:true},orderBy:{orderIndex:'asc'}}}});
      await db.attemptSession.create({data:{attemptId:created.id,tokenHash:tokenHash(token),expiresAt:nowExpires}});
      return {...present(created),sessionToken:token};
    } catch(error) { if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002'){const duplicate=await db.attempt.findFirstOrThrow({where:{examSessionId:session.id,studentId:student.id,attemptNumber:1},include:{questions:{include:{answer:true},orderBy:{orderIndex:'asc'}}}});if(duplicate.status==='IN_PROGRESS'){await db.attemptSession.updateMany({where:{attemptId:duplicate.id,revokedAt:null},data:{revokedAt:now}});await db.attemptSession.create({data:{attemptId:duplicate.id,tokenHash:tokenHash(token),expiresAt:duplicate.expiresAt}});return {...present(duplicate),sessionToken:token};}throw new Error('Attempt limit reached.');} throw error; }
   });
 }
 async get(id:string){const a=await this.expire(id);if(!a)return null;const full=await prisma.attempt.findUnique({where:{id},include:{questions:{include:{answer:true},orderBy:{orderIndex:'asc'}}}});return full?present(full):null;}
 async authorize(attemptId:string, token:string){
  const attempt=await this.expire(attemptId);
  if(!attempt||attempt.status!=='IN_PROGRESS')return false;
  const session=await prisma.attemptSession.findFirst({where:{attemptId,tokenHash:tokenHash(token),revokedAt:null,expiresAt:{gt:new Date()}}});
  return Boolean(session);
 }
 async saveAnswer(input:Parameters<AttemptPort['saveAnswer']>[0]){
  const a=await this.expire(input.attemptId);if(!a||a.status!=='IN_PROGRESS')throw new Error('This attempt has expired.');
  const question=await prisma.attemptQuestion.findFirst({where:{id:input.questionId,attemptId:input.attemptId}});if(!question)throw new Error('Question does not belong to this attempt.');
  const now=new Date();
  const updated=await prisma.answer.updateMany({where:{attemptQuestionId:input.questionId,clientRevision:{lt:input.clientRevision}},data:{clientRevision:input.clientRevision,serverRevision:{increment:1},answerJson:input.answer as Prisma.InputJsonValue,lastSavedAt:now}});
  if(updated.count===1){const answer=await prisma.answer.findUniqueOrThrow({where:{attemptQuestionId:input.questionId}});return {serverRevision:answer.serverRevision,savedAt:answer.lastSavedAt.toISOString(),idempotent:false};}
  try {
   const answer=await prisma.answer.create({data:{attemptQuestionId:input.questionId,clientRevision:input.clientRevision,answerJson:input.answer as Prisma.InputJsonValue,firstAnsweredAt:now}});
   return {serverRevision:answer.serverRevision,savedAt:answer.lastSavedAt.toISOString(),idempotent:false};
  } catch(error) {
   if(!(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002'))throw error;
   const current=await prisma.answer.findUniqueOrThrow({where:{attemptQuestionId:input.questionId}});
   return {serverRevision:current.serverRevision,savedAt:current.lastSavedAt.toISOString(),idempotent:current.clientRevision===input.clientRevision};
  }
 }
 async recordEvent(input:Parameters<AttemptPort['recordEvent']>[0]){const attempt=await this.expire(input.attemptId);if(!attempt||attempt.status!=='IN_PROGRESS')throw new Error('This attempt has expired.');const recent=await prisma.antiCheatEvent.findFirst({where:{attemptId:input.attemptId,type:input.event.type,receivedAtServer:{gte:new Date(Date.now()-3000)}}});if(!recent)await prisma.antiCheatEvent.create({data:{attemptId:input.attemptId,type:input.event.type,metadataJson:input.event.metadata?input.event.metadata as Prisma.InputJsonValue:Prisma.JsonNull}});return {recorded:!recent};}
 async submit(id:string){const a=await this.expire(id);if(!a)return null;if(a.status!=='IN_PROGRESS')return {status:a.status,submittedAt:a.submittedAt?.toISOString()};const status=finalizeStatus(a.status,new Date(),a.expiresAt,true);await prisma.$transaction(async db=>{const current=await db.attempt.findUniqueOrThrow({where:{id}});if(current.status==='IN_PROGRESS')await db.attempt.update({where:{id},data:{status,submittedAt:current.submittedAt??new Date()}});});const full=await prisma.attempt.findUniqueOrThrow({where:{id},include:{questions:{include:{answer:true}}}});const score=full.questions.reduce((sum,q)=>{const key=object(q.gradingSnapshotJson).key as {correctOptionIds:string[]}|undefined;const answer=object(q.answer?.answerJson??null);const chosen=(answer.selectedOptionIds as string[]|undefined)??(answer.selectedOptionId?[answer.selectedOptionId as string]:[]);return sum+(key?scoreChoice(chosen,key,Number(q.maxPoints)):0)},0);await prisma.attempt.update({where:{id},data:{autoScore:score,gradingStatus:full.questions.some(q=>object(q.gradingSnapshotJson).rubric)?'NEEDS_REVIEW':'AUTO_GRADED'}});await prisma.attemptSession.updateMany({where:{attemptId:id,revokedAt:null},data:{revokedAt:new Date()}});return {status:full.status,autoScore:score,submittedAt:full.submittedAt?.toISOString()??new Date().toISOString()};}
 private async expire(id:string){const a=await prisma.attempt.findUnique({where:{id}});if(a?.status==='IN_PROGRESS'&&a.expiresAt<=new Date())return prisma.attempt.update({where:{id},data:{status:'AUTO_SUBMITTED',submittedAt:new Date()}});return a;}
}
