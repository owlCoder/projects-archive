import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, QuestionStatus, QuestionType, Role } from '@prisma/client';
import { oibSeedQuestions, type OibSeedQuestion } from './oib-questions.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required.');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const demoStudents = [
  ['Marko', 'Marković'], ['Jovana', 'Petrović'], ['Nikola', 'Jovanović'], ['Milica', 'Ilić'],
  ['Stefan', 'Nikolić'], ['Tamara', 'Stanković'], ['Luka', 'Savić'], ['Katarina', 'Pavlović'],
  ['Nemanja', 'Đorđević'], ['Anja', 'Ristić'], ['Miloš', 'Milošević'], ['Teodora', 'Kovačević'],
  ['Aleksandar', 'Popović'], ['Marija', 'Lazić'], ['Vuk', 'Vasić'], ['Jelena', 'Matić'],
  ['Filip', 'Milanović'], ['Sara', 'Janković'], ['Ognjen', 'Radulović'], ['Ivana', 'Tomić'],
  ['Dušan', 'Mandić'], ['Kristina', 'Šarić'], ['Bojan', 'Đukić'], ['Mina', 'Babić'],
  ['Petar', 'Stojanović'], ['Andrea', 'Mladenović'], ['Uroš', 'Simić'], ['Nina', 'Pantić'],
  ['Vladimir', 'Živanović'], ['Isidora', 'Knežević'], ['Mihajlo', 'Rakić'], ['Ana', 'Bogdanović'],
] as const;

const templateId = '00000000-0000-4000-8000-000000000101';
const templateVersionId = '00000000-0000-4000-8000-000000000102';
const sessionId = '00000000-0000-4000-8000-000000000001';
const genericPromptPrefixes = [
  'Navedite dve mere koje smanjuju rizik u oblasti',
  'Koja tvrdnja tačno opisuje oblast',
  'Koja kontrola najbolje smanjuje bezbednosni rizik u oblasti',
];

const isChoice = (type: OibSeedQuestion['type']) => type === 'SINGLE_CHOICE' || type === 'MULTIPLE_CHOICE';
const questionType = (type: OibSeedQuestion['type']) => QuestionType[type];

function questionRevisionData(definition: OibSeedQuestion, adminId: string) {
  const choice = isChoice(definition.type);
  return {
    type: questionType(definition.type),
    prompt: definition.prompt,
    helperText: definition.helperText ?? null,
    topic: definition.topic,
    difficulty: definition.difficulty,
    defaultPoints: definition.points,
    createdByAdminId: adminId,
    optionsJson: choice ? definition.options?.map(({ id, text }) => ({ id, text })) ?? [] : undefined,
    gradingKeyJson: choice ? {
      correctOptionIds: definition.options?.filter((option) => option.correct).map((option) => option.id) ?? [],
      scoringMode: 'ALL_OR_NOTHING',
    } : undefined,
    rubricJson: choice ? undefined : definition.rubric,
    publishedAt: new Date(),
  };
}

async function seedQuestionBank(subjectId: string, adminId: string) {
  const existing = await db.question.findMany({
    where: { subjectId },
    orderBy: { createdAt: 'asc' },
    include: { revisions: { orderBy: { revisionNumber: 'asc' } } },
  });

  for (const [index, definition] of oibSeedQuestions.entries()) {
    const current = existing[index];
    const revisionData = questionRevisionData(definition, adminId);

    if (!current) {
      const question = await db.question.create({ data: { subjectId, status: QuestionStatus.PUBLISHED, createdByAdminId: adminId } });
      const revision = await db.questionRevision.create({ data: { questionId: question.id, revisionNumber: 1, ...revisionData } });
      await db.question.update({ where: { id: question.id }, data: { currentRevisionId: revision.id } });
      continue;
    }

    const firstRevision = current.revisions[0];
    const looksLikeLegacySeed = firstRevision && genericPromptPrefixes.some((prefix) => firstRevision.prompt.startsWith(prefix));
    if (!looksLikeLegacySeed) continue;

    await db.questionRevision.update({
      where: { id: firstRevision.id },
      data: revisionData,
    });
    await db.question.update({
      where: { id: current.id },
      data: { status: QuestionStatus.PUBLISHED, currentRevisionId: firstRevision.id, archivedAt: null },
    });
  }
}

async function seed() {
  const admin = await db.adminUser.upsert({
    where: { email: 'assistant@quickquiz.local' },
    update: { displayName: 'Demo asistent', isActive: true },
    create: {
      email: 'assistant@quickquiz.local',
      displayName: 'Demo asistent',
      passwordHash: await argon2.hash('ChangeMe-QuickQuiz-2026!', { type: argon2.argon2id }),
      role: Role.ADMIN,
    },
  });

  const subject = await db.subject.upsert({
    where: { code: 'OIB' },
    update: {
      name: 'Osnove informacione bezbednosti',
      description: 'Predmet obuhvata osnovne principe informacione bezbednosti, upravljanje pristupom, rizicima, incidentima i zaštitom podataka.',
      isActive: true,
    },
    create: {
      code: 'OIB',
      name: 'Osnove informacione bezbednosti',
      description: 'Predmet obuhvata osnovne principe informacione bezbednosti, upravljanje pristupom, rizicima, incidentima i zaštitom podataka.',
    },
  });

  for (const [index, [firstName, lastName]] of demoStudents.entries()) {
    const studentIndex = `RA-${String(index + 101)}/2023`;
    const student = await db.student.upsert({
      where: { indexCanonical: studentIndex },
      update: { indexDisplay: studentIndex, firstName, lastName },
      create: { indexCanonical: studentIndex, indexDisplay: studentIndex, firstName, lastName },
    });
    await db.enrollment.upsert({
      where: { subjectId_studentId: { subjectId: subject.id, studentId: student.id } },
      update: { isActive: true },
      create: { subjectId: subject.id, studentId: student.id },
    });
  }

  await seedQuestionBank(subject.id, admin.id);

  const template = await db.examTemplate.upsert({
    where: { id: templateId },
    update: {
      subjectId: subject.id,
      name: 'Teorijski test – OIB',
      description: 'Deset nasumično izabranih pitanja iz objavljene OIB baze. Redosled pitanja i ponuđenih odgovora se menja po studentu.',
      status: 'PUBLISHED',
      currentVersionId: templateVersionId,
    },
    create: {
      id: templateId,
      subjectId: subject.id,
      name: 'Teorijski test – OIB',
      description: 'Deset nasumično izabranih pitanja iz objavljene OIB baze. Redosled pitanja i ponuđenih odgovora se menja po studentu.',
      status: 'PUBLISHED',
      currentVersionId: templateVersionId,
      createdByAdminId: admin.id,
    },
  });

  await db.examTemplateVersion.upsert({
    where: { id: templateVersionId },
    update: { questionCount: 10, maxScore: 20, shuffleQuestions: true, shuffleOptions: true, publishedAt: new Date() },
    create: {
      id: templateVersionId,
      examTemplateId: template.id,
      versionNumber: 1,
      questionCount: 10,
      maxScore: 20,
      shuffleQuestions: true,
      shuffleOptions: true,
      createdByAdminId: admin.id,
      publishedAt: new Date(),
    },
  });

  await db.examTemplateRule.upsert({
    where: { templateVersionId_orderIndex: { templateVersionId, orderIndex: 0 } },
    update: { count: 10, pointsEach: 2 },
    create: { templateVersionId, orderIndex: 0, count: 10, pointsEach: 2 },
  });

  const demoSessions = [
    { id: sessionId, title: 'OIB – Teorijski test – Grupa 1', passcode: 'OIB-G1-2026', duration: 1200, status: 'SCHEDULED' as const },
    { id: '00000000-0000-4000-8000-000000000002', title: 'OIB – Teorijski test – Grupa 2', passcode: 'OIB-G2-2026', duration: 1200, status: 'SCHEDULED' as const },
    { id: '00000000-0000-4000-8000-000000000003', title: 'OIB – Probni test', passcode: 'OIB-PROBA', duration: 900, status: 'OPEN' as const },
    { id: '00000000-0000-4000-8000-000000000004', title: 'OIB – Kolokvijum 1', passcode: 'OIB-K1', duration: 1800, status: 'SCHEDULED' as const },
  ];

  for (const demoSession of demoSessions) {
    const passcodeHash = await argon2.hash(demoSession.passcode, { type: argon2.argon2id });
    await db.examSession.upsert({
      where: { id: demoSession.id },
      update: {
        subjectId: subject.id,
        templateVersionId,
        title: demoSession.title,
        status: demoSession.status,
        opensAt: new Date(Date.now() - 3_600_000),
        closesAt: new Date(Date.now() + 86_400_000),
        attemptDurationSeconds: demoSession.duration,
        maxAttemptsPerStudent: 1,
        passcodeEnabled: true,
        passcodeHash,
        passcodeVersion: 1,
        rosterMode: 'ALL_ACTIVE_ENROLLMENTS',
        resultReleaseMode: 'HIDDEN',
      },
      create: {
        id: demoSession.id,
        subjectId: subject.id,
        templateVersionId,
        title: demoSession.title,
        status: demoSession.status,
        opensAt: new Date(Date.now() - 3_600_000),
        closesAt: new Date(Date.now() + 86_400_000),
        attemptDurationSeconds: demoSession.duration,
        maxAttemptsPerStudent: 1,
        passcodeEnabled: true,
        passcodeHash,
        passcodeVersion: 1,
        rosterMode: 'ALL_ACTIVE_ENROLLMENTS',
        resultReleaseMode: 'HIDDEN',
        createdByAdminId: admin.id,
      },
    });
  }

  const questions = await db.question.findMany({
    where: { subjectId: subject.id, status: 'PUBLISHED', currentRevisionId: { not: null } },
    include: { revisions: { where: { publishedAt: { not: null } }, orderBy: { revisionNumber: 'desc' }, take: 1 } },
  });

  for (const demoSession of demoSessions) {
    await db.examSessionCandidate.deleteMany({ where: { examSessionId: demoSession.id } });
    await db.examSessionCandidate.createMany({
      data: questions.flatMap((question) => question.revisions[0]
        ? [{ examSessionId: demoSession.id, questionId: question.id, revisionId: question.revisions[0].id, ruleOrderIndex: 0, pointsEach: 2 }]
        : []),
    });
  }

  console.log(`Seeded ${admin.email}, OIB, ${demoStudents.length} demo students, ${oibSeedQuestions.length} realistic Serbian questions and ${demoSessions.length} demo sessions.`);
}

seed().finally(() => db.$disconnect());
