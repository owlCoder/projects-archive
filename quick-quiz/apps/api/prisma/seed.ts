import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, QuestionStatus, QuestionType, Role } from '@prisma/client';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required.');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const topics = ['Identity & RBAC', 'Authorization', 'Policies', 'Threat modeling', 'MFA & sessions', 'Incidents', 'ABAC & risk', 'Controls'];
const templateId = '00000000-0000-4000-8000-000000000101';
const templateVersionId = '00000000-0000-4000-8000-000000000102';
const sessionId = '00000000-0000-4000-8000-000000000001';

async function seed() {
  const admin = await db.adminUser.upsert({
    where: { email: 'assistant@quickquiz.local' },
    update: {},
    create: { email: 'assistant@quickquiz.local', displayName: 'Demo Assistant', passwordHash: await argon2.hash('ChangeMe-QuickQuiz-2026!', { type: argon2.argon2id }), role: Role.ADMIN },
  });
  const subject = await db.subject.upsert({
    where: { code: 'OIB' },
    update: { isActive: true },
    create: { code: 'OIB', name: 'Osnove informacione bezbednosti', description: 'Development demonstration course' },
  });
  await Promise.all(['ERS', 'ODP'].map((code) => db.subject.upsert({ where: { code }, update: {}, create: { code, name: code } })));

  for (let index = 1; index <= 32; index += 1) {
    const studentIndex = `SW-${String(index).padStart(2, '0')}/2024`;
    const student = await db.student.upsert({
      where: { indexCanonical: studentIndex },
      update: {},
      create: { indexCanonical: studentIndex, indexDisplay: studentIndex, firstName: `Demo${index}`, lastName: 'Student' },
    });
    await db.enrollment.upsert({
      where: { subjectId_studentId: { subjectId: subject.id, studentId: student.id } },
      update: { isActive: true },
      create: { subjectId: subject.id, studentId: student.id },
    });
  }

  for (let index = 1; index <= 32; index += 1) {
    const exists = await db.question.findFirst({ where: { subjectId: subject.id }, orderBy: { createdAt: 'asc' }, skip: index - 1 });
    if (exists) continue;
    const question = await db.question.create({ data: { subjectId: subject.id, status: QuestionStatus.PUBLISHED, createdByAdminId: admin.id } });
    const type = index % 8 === 0 ? QuestionType.LONG_TEXT : index % 7 === 0 ? QuestionType.SHORT_TEXT : index % 3 === 0 ? QuestionType.MULTIPLE_CHOICE : QuestionType.SINGLE_CHOICE;
    const choice = type === QuestionType.SINGLE_CHOICE || type === QuestionType.MULTIPLE_CHOICE;
    const topic = topics[(index - 1) % topics.length]!;
    const revision = await db.questionRevision.create({
      data: {
        questionId: question.id,
        revisionNumber: 1,
        type,
        prompt: `In ${topic}, which control best reduces the described information-security risk?`,
        topic,
        difficulty: (index % 3) + 1,
        defaultPoints: 2,
        createdByAdminId: admin.id,
        optionsJson: choice ? [
          { id: 'a', text: 'Apply least privilege and verify access continuously' },
          { id: 'b', text: 'Disable audit logging to reduce noise' },
          { id: 'c', text: 'Share one permanent administrator account' },
        ] : undefined,
        gradingKeyJson: choice ? { correctOptionIds: ['a'], scoringMode: 'ALL_OR_NOTHING' } : undefined,
        rubricJson: choice ? undefined : {
          criteria: [{
            id: 'core',
            label: 'Accuracy and reasoning',
            points: 2,
            guidance: 'Identifies the relevant control, explains why it reduces risk, and names one practical implementation detail.',
          }],
        },
        publishedAt: new Date(),
      },
    });
    await db.question.update({ where: { id: question.id }, data: { currentRevisionId: revision.id } });
  }

  const template = await db.examTemplate.upsert({
    where: { id: templateId },
    update: { subjectId: subject.id, name: 'OIB · Theory test', status: 'PUBLISHED', currentVersionId: templateVersionId },
    create: { id: templateId, subjectId: subject.id, name: 'OIB · Theory test', description: 'Development template with a broad ten-question pool.', status: 'PUBLISHED', currentVersionId: templateVersionId, createdByAdminId: admin.id },
  });
  await db.examTemplateVersion.upsert({
    where: { id: templateVersionId },
    update: { questionCount: 10, maxScore: 20, shuffleQuestions: true, shuffleOptions: true, publishedAt: new Date() },
    create: { id: templateVersionId, examTemplateId: template.id, versionNumber: 1, questionCount: 10, maxScore: 20, shuffleQuestions: true, shuffleOptions: true, createdByAdminId: admin.id, publishedAt: new Date() },
  });
  await db.examTemplateRule.upsert({
    where: { templateVersionId_orderIndex: { templateVersionId, orderIndex: 0 } },
    update: { count: 10, pointsEach: 2 },
    create: { templateVersionId, orderIndex: 0, count: 10, pointsEach: 2 },
  });

  const passcodeHash = await argon2.hash('OIB2026', { type: argon2.argon2id });
  await db.examSession.upsert({
    where: { id: sessionId },
    update: { subjectId: subject.id, templateVersionId, status: 'SCHEDULED', opensAt: new Date(Date.now() - 3_600_000), closesAt: new Date(Date.now() + 86_400_000), passcodeEnabled: true, passcodeHash, passcodeVersion: 1, rosterMode: 'ALL_ACTIVE_ENROLLMENTS' },
    create: { id: sessionId, subjectId: subject.id, templateVersionId, title: 'OIB Theory test 1', status: 'SCHEDULED', opensAt: new Date(Date.now() - 3_600_000), closesAt: new Date(Date.now() + 86_400_000), attemptDurationSeconds: 1200, passcodeEnabled: true, passcodeHash, passcodeVersion: 1, rosterMode: 'ALL_ACTIVE_ENROLLMENTS', createdByAdminId: admin.id },
  });

  const questions = await db.question.findMany({ where: { subjectId: subject.id, status: 'PUBLISHED', currentRevisionId: { not: null } }, include: { revisions: { where: { publishedAt: { not: null } }, orderBy: { revisionNumber: 'desc' }, take: 1 } } });
  await db.examSessionCandidate.deleteMany({ where: { examSessionId: sessionId } });
  await db.examSessionCandidate.createMany({
    data: questions.flatMap((question) => question.revisions[0] ? [{ examSessionId: sessionId, questionId: question.id, revisionId: question.revisions[0].id, ruleOrderIndex: 0, pointsEach: 2 }] : []),
  });

  console.log(`Seeded ${admin.email}, OIB, 32 demo students, a published template and a scheduled demo session.`);
}

seed().finally(() => db.$disconnect());
