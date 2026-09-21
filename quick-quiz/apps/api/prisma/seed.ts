import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, QuestionStatus, QuestionType, Role } from '@prisma/client';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required.');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const topics = ['Identity & RBAC', 'Authorization', 'Policies', 'Threat modeling', 'MFA & sessions', 'Incidents', 'ABAC & risk', 'Controls'];

async function seed() {
  const admin = await db.adminUser.upsert({ where:{email:'assistant@quickquiz.local'}, update:{}, create:{email:'assistant@quickquiz.local',displayName:'Demo Assistant',passwordHash:await argon2.hash('ChangeMe-QuickQuiz-2026!',{type:argon2.argon2id}),role:Role.ADMIN} });
  const subject = await db.subject.upsert({where:{code:'OIB'},update:{},create:{code:'OIB',name:'Osnove informacione bezbednosti',description:'Development demonstration course'}});
  await Promise.all(['ERS','ODP'].map((code)=>db.subject.upsert({where:{code},update:{},create:{code,name:code}})));
  for(let i=1;i<=32;i++){const index=`SW-${String(i).padStart(2,'0')}/2024`;const student=await db.student.upsert({where:{indexCanonical:index},update:{},create:{indexCanonical:index,indexDisplay:index,firstName:`Demo${i}`,lastName:'Student'}});await db.enrollment.upsert({where:{subjectId_studentId:{subjectId:subject.id,studentId:student.id}},update:{isActive:true},create:{subjectId:subject.id,studentId:student.id}})}
  for(let i=1;i<=32;i++){const exists=await db.question.findFirst({where:{subjectId:subject.id},orderBy:{createdAt:'asc'},skip:i-1});if(exists)continue;const question=await db.question.create({data:{subjectId:subject.id,status:QuestionStatus.PUBLISHED,createdByAdminId:admin.id}});const type=i%8===0?QuestionType.LONG_TEXT:i%7===0?QuestionType.SHORT_TEXT:i%3===0?QuestionType.MULTIPLE_CHOICE:QuestionType.SINGLE_CHOICE;const choice=type===QuestionType.SINGLE_CHOICE||type===QuestionType.MULTIPLE_CHOICE;const revision=await db.questionRevision.create({data:{questionId:question.id,revisionNumber:1,type,prompt:`In ${topics[(i-1)%topics.length]}, which control best reduces the described information-security risk?`,topic:topics[(i-1)%topics.length]!,difficulty:(i%3)+1,defaultPoints:2,createdByAdminId:admin.id,optionsJson:choice?[{id:'a',text:'Apply least privilege and verify access continuously'},{id:'b',text:'Disable audit logging to reduce noise'},{id:'c',text:'Share one permanent administrator account'}]:undefined,gradingKeyJson:choice?{correctOptionIds:type===QuestionType.MULTIPLE_CHOICE?['a']:['a'],scoringMode:'ALL_OR_NOTHING'}:undefined,rubricJson:choice?undefined:{criteria:'Identifies the relevant control, explains why it reduces risk, and names one practical implementation detail.',points:2},publishedAt:new Date()}});await db.question.update({where:{id:question.id},data:{currentRevisionId:revision.id}})}
  const passcodeHash=await argon2.hash('OIB2026',{type:argon2.argon2id});await db.examSession.upsert({where:{id:'00000000-0000-4000-8000-000000000001'},update:{opensAt:new Date(Date.now()-3600000),closesAt:new Date(Date.now()+86400000),passcodeHash},create:{id:'00000000-0000-4000-8000-000000000001',subjectId:subject.id,title:'OIB Theory test 1',opensAt:new Date(Date.now()-3600000),closesAt:new Date(Date.now()+86400000),attemptDurationSeconds:1200,passcodeHash}});
  console.log(`Seeded ${admin.email}, OIB, 32 demo students and 32 published questions.`);
}
seed().finally(()=>db.$disconnect());
