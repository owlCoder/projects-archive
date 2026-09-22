import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, QuestionStatus, QuestionType, Role } from '@prisma/client';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required.');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const topics = ['Osnovni pojmovi', 'CIA model', 'Klasifikacija podataka', 'Autentikacija', 'Autorizacija i RBAC', 'Lozinke i MFA', 'Upravljanje rizikom', 'Incidenti', 'Mrežna bezbednost', 'Zaštita podataka'];
const demoStudents = [['Marko','Marković'],['Jovana','Petrović'],['Nikola','Jovanović'],['Milica','Ilić'],['Stefan','Nikolić'],['Tamara','Stanković'],['Luka','Savić'],['Katarina','Pavlović'],['Nemanja','Đorđević'],['Anja','Ristić'],['Miloš','Milošević'],['Teodora','Kovačević'],['Aleksandar','Popović'],['Marija','Lazić'],['Vuk','Vasić'],['Jelena','Matić'],['Filip','Milanović'],['Sara','Janković'],['Ognjen','Radulović'],['Ivana','Tomić'],['Dušan','Mandić'],['Kristina','Šarić'],['Bojan','Đukić'],['Mina','Babić'],['Petar','Stojanović'],['Andrea','Mladenović'],['Uroš','Simić'],['Nina','Pantić'],['Vladimir','Živanović'],['Isidora','Knežević'],['Mihajlo','Rakić'],['Ana','Bogdanović']] as const;
const templateId = '00000000-0000-4000-8000-000000000101';
const templateVersionId = '00000000-0000-4000-8000-000000000102';
const sessionId = '00000000-0000-4000-8000-000000000001';

async function seed() {
  const admin = await db.adminUser.upsert({
    where: { email: 'assistant@quickquiz.local' },
    update: { displayName: 'Demo asistent' },
    create: { email: 'assistant@quickquiz.local', displayName: 'Demo asistent', passwordHash: await argon2.hash('ChangeMe-QuickQuiz-2026!', { type: argon2.argon2id }), role: Role.ADMIN },
  });
  const subject = await db.subject.upsert({
    where: { code: 'OIB' },
    update: { isActive: true },
    create: { code: 'OIB', name: 'Osnove informacione bezbednosti', description: 'Demo predmet za upravljanje testovima iz osnova informacione bezbednosti.' },
  });
  await Promise.all(['ERS', 'ODP'].map((code) => db.subject.upsert({ where: { code }, update: {}, create: { code, name: code } })));

  for (const [index, [firstName, lastName]] of demoStudents.entries()) {
    const studentIndex = `RA-${String(index + 101)}/2023`;
    const student = await db.student.upsert({
      where: { indexCanonical: studentIndex },
      update: { indexDisplay: studentIndex, firstName, lastName }, create: { indexCanonical: studentIndex, indexDisplay: studentIndex, firstName, lastName },
    });
    await db.enrollment.upsert({
      where: { subjectId_studentId: { subjectId: subject.id, studentId: student.id } },
      update: { isActive: true },
      create: { subjectId: subject.id, studentId: student.id },
    });
  }

  for (let index = 1; index <= 48; index += 1) {
    const exists = await db.question.findFirst({ where: { subjectId: subject.id }, orderBy: { createdAt: 'asc' }, skip: index - 1 });
    if (exists) continue;
    const question = await db.question.create({ data: { subjectId: subject.id, status: QuestionStatus.PUBLISHED, createdByAdminId: admin.id } });
    const type = index % 8 === 0 ? QuestionType.LONG_TEXT : index % 7 === 0 ? QuestionType.SHORT_TEXT : index % 3 === 0 ? QuestionType.MULTIPLE_CHOICE : QuestionType.SINGLE_CHOICE;
    const choice = type === QuestionType.SINGLE_CHOICE || type === QuestionType.MULTIPLE_CHOICE;
    const trueFalse = choice && index % 5 === 0;
    const topic = topics[(index - 1) % topics.length]!;
    const revision = await db.questionRevision.create({
      data: {
        questionId: question.id,
        revisionNumber: 1,
        type,
        prompt: type === QuestionType.LONG_TEXT || type === QuestionType.SHORT_TEXT ? `Navedite dve mere koje smanjuju rizik u oblasti „${topic}“ i ukratko objasnite njihovu svrhu.` : index % 5 === 0 ? `Koja tvrdnja tačno opisuje oblast „${topic}“?` : `Koja kontrola najbolje smanjuje bezbednosni rizik u oblasti „${topic}“?`,
        topic,
        difficulty: (index % 3) + 1,
        defaultPoints: 2,
        createdByAdminId: admin.id,
        optionsJson: choice ? (trueFalse ? [
          { id: 'a', text: 'Tačno' },
          { id: 'b', text: 'Netačno' },
        ] : [
          { id: 'a', text: 'Primena najmanjih privilegija i redovna provera pristupa' },
          { id: 'b', text: 'Isključivanje evidencije događaja radi manjeg obima podataka' },
          { id: 'c', text: 'Deljenje jednog trajnog administratorskog naloga' },
        ]) : undefined,
        gradingKeyJson: choice ? { correctOptionIds: ['a'], scoringMode: 'ALL_OR_NOTHING' } : undefined,
        rubricJson: choice ? undefined : {
          criteria: [{
            id: 'core',
            label: 'Tačnost i obrazloženje',
            points: 2,
            guidance: 'Navodi odgovarajuće mere, objašnjava kako smanjuju rizik i daje praktičan primer.',
          }],
        },
        publishedAt: new Date(),
      },
    });
    await db.question.update({ where: { id: question.id }, data: { currentRevisionId: revision.id } });
  }

  const template = await db.examTemplate.upsert({
    where: { id: templateId },
    update: { subjectId: subject.id, name: 'Teorijski test – OIB', status: 'PUBLISHED', currentVersionId: templateVersionId },
    create: { id: templateId, subjectId: subject.id, name: 'Teorijski test – OIB', description: 'Teorijski test sa uravnoteženim skupom pitanja.', status: 'PUBLISHED', currentVersionId: templateVersionId, createdByAdminId: admin.id },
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

  const passcodeHash = await argon2.hash('OIB-G1-2026', { type: argon2.argon2id });
  await db.examSession.upsert({
    where: { id: sessionId },
    update: { subjectId: subject.id, templateVersionId, title: 'OIB – Teorijski test – Grupa 1', status: 'SCHEDULED', opensAt: new Date(Date.now() - 3_600_000), closesAt: new Date(Date.now() + 86_400_000), attemptDurationSeconds: 1200, passcodeEnabled: true, passcodeHash, passcodeVersion: 1, rosterMode: 'ALL_ACTIVE_ENROLLMENTS' },
    create: { id: sessionId, subjectId: subject.id, templateVersionId, title: 'OIB – Teorijski test – Grupa 1', status: 'SCHEDULED', opensAt: new Date(Date.now() - 3_600_000), closesAt: new Date(Date.now() + 86_400_000), attemptDurationSeconds: 1200, passcodeEnabled: true, passcodeHash, passcodeVersion: 1, rosterMode: 'ALL_ACTIVE_ENROLLMENTS', createdByAdminId: admin.id },
  });
  const additionalSessions = [
    ['00000000-0000-4000-8000-000000000002', 'OIB – Teorijski test – Grupa 2', 'OIB-G2-2026', 1200, 'SCHEDULED'],
    ['00000000-0000-4000-8000-000000000003', 'OIB – Probni test', 'OIB-PROBA', 900, 'OPEN'],
    ['00000000-0000-4000-8000-000000000004', 'OIB – Kolokvijum 1', 'OIB-K1', 1800, 'SCHEDULED'],
  ] as const;
  for (const [id, title, passcode, duration, status] of additionalSessions) {
    await db.examSession.upsert({
      where: { id },
      update: { subjectId: subject.id, templateVersionId, title, status, opensAt: new Date(Date.now() - 3_600_000), closesAt: new Date(Date.now() + 86_400_000), attemptDurationSeconds: duration, passcodeEnabled: true, passcodeHash: await argon2.hash(passcode), passcodeVersion: 1, rosterMode: 'ALL_ACTIVE_ENROLLMENTS' },
      create: { id, subjectId: subject.id, templateVersionId, title, status, opensAt: new Date(Date.now() - 3_600_000), closesAt: new Date(Date.now() + 86_400_000), attemptDurationSeconds: duration, passcodeEnabled: true, passcodeHash: await argon2.hash(passcode), passcodeVersion: 1, rosterMode: 'ALL_ACTIVE_ENROLLMENTS', createdByAdminId: admin.id },
    });
  }

  const questions = await db.question.findMany({ where: { subjectId: subject.id, status: 'PUBLISHED', currentRevisionId: { not: null } }, include: { revisions: { where: { publishedAt: { not: null } }, orderBy: { revisionNumber: 'desc' }, take: 1 } } });
  await db.examSessionCandidate.deleteMany({ where: { examSessionId: sessionId } });
  await db.examSessionCandidate.createMany({
    data: questions.flatMap((question) => question.revisions[0] ? [{ examSessionId: sessionId, questionId: question.id, revisionId: question.revisions[0].id, ruleOrderIndex: 0, pointsEach: 2 }] : []),
  });
  for (const id of additionalSessions.map((session) => session[0])) {
    await db.examSessionCandidate.deleteMany({ where: { examSessionId: id } });
    await db.examSessionCandidate.createMany({ data: questions.flatMap((question) => question.revisions[0] ? [{ examSessionId: id, questionId: question.id, revisionId: question.revisions[0].id, ruleOrderIndex: 0, pointsEach: 2 }] : []) });
  }

  console.log(`Seeded ${admin.email}, OIB, 32 students, 48 Serbian questions and four demo sessions.`);
}

seed().finally(() => db.$disconnect());
