import argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { randomInt } from 'node:crypto';
import { prisma } from '../../../infrastructure/prisma.js';
import { matchesRule, validateTemplateRules, type Candidate, type TemplateDraft, type TemplateRule } from '../../templates/domain/index.js';
import { validateSession, type SessionDraft, type SessionPort } from '../domain/index.js';

const candidateRows = async (subjectId: string): Promise<Candidate[]> => {
  const rows = await prisma.question.findMany({
    where: { subjectId, status: 'PUBLISHED', currentRevisionId: { not: null } },
    include: { revisions: { where: { publishedAt: { not: null } }, orderBy: { revisionNumber: 'desc' }, take: 1 } },
  });
  return rows.flatMap((row) => {
    const revision = row.revisions[0];
    if (!revision) return [];
    return [{
      questionId: row.id,
      revisionId: revision.id,
      topic: revision.topic,
      type: revision.type as Candidate['type'],
      difficulty: revision.difficulty,
      tags: Array.isArray(revision.tagsJson) ? revision.tagsJson.filter((tag): tag is string => typeof tag === 'string') : [],
      points: Number(revision.defaultPoints),
      prompt: revision.prompt,
    }];
  });
};

const rules = (rows: Array<{ orderIndex: number; count: number; pointsEach: unknown; topicFilter: string | null; questionTypesJson: Prisma.JsonValue; difficultyMin: number | null; difficultyMax: number | null; requiredTagsJson: Prisma.JsonValue; excludedTagsJson: Prisma.JsonValue }>): TemplateRule[] => rows.map((row) => ({
  orderIndex: row.orderIndex,
  count: row.count,
  pointsEach: Number(row.pointsEach),
  ...(row.topicFilter ? { topicFilter: row.topicFilter } : {}),
  ...(Array.isArray(row.questionTypesJson) ? { questionTypes: row.questionTypesJson as TemplateRule['questionTypes'] } : {}),
  ...(row.difficultyMin === null ? {} : { difficultyMin: row.difficultyMin }),
  ...(row.difficultyMax === null ? {} : { difficultyMax: row.difficultyMax }),
  ...(Array.isArray(row.requiredTagsJson) ? { requiredTags: row.requiredTagsJson as string[] } : {}),
  ...(Array.isArray(row.excludedTagsJson) ? { excludedTags: row.excludedTagsJson as string[] } : {}),
}));

const code = () => `QQ-${randomInt(100000, 999999)}`;

async function ensureSelectedStudentsAreEligible(input: SessionDraft) {
  if (input.rosterMode !== 'SELECTED_STUDENTS') return;
  const ids = [...new Set(input.selectedStudentIds ?? [])];
  const count = await prisma.enrollment.count({ where: { subjectId: input.subjectId, studentId: { in: ids }, isActive: true } });
  if (count !== ids.length) throw new Error('Izabrani studenti moraju biti na aktivnom spisku ovog predmeta.');
}

export class PrismaSessionPort implements SessionPort {
  async list(filter: { status?: string; search?: string } = {}) {
    return prisma.examSession.findMany({
      where: {
        ...(filter.status ? { status: filter.status as never } : {}),
        ...(filter.search ? { title: { contains: filter.search, mode: 'insensitive' } } : {}),
      },
      include: { subject: true, templateVersion: { include: { template: true } } },
      orderBy: { opensAt: 'asc' },
    });
  }

  async get(id: string) {
    return prisma.examSession.findUnique({
      where: { id },
      include: { subject: true, templateVersion: { include: { template: true, rules: true } }, selectedStudents: { include: { student: true } }, candidateQuestions: true },
    });
  }

  async create(actorId: string, input: SessionDraft) {
    const errors = validateSession(input);
    if (errors.length) throw new Error(errors.join(' '));
    await ensureSelectedStudentsAreEligible(input);
    const template = await prisma.examTemplateVersion.findUnique({ where: { id: input.templateVersionId }, include: { template: true } });
    if (!template?.publishedAt || template.template.subjectId !== input.subjectId) throw new Error('Izaberite objavljenu verziju šablona koja pripada ovom predmetu.');
    const passcode = input.passcodeEnabled ? code() : undefined;
    const data = {
      subjectId: input.subjectId,
      templateVersionId: input.templateVersionId,
      title: input.title.trim(),
      status: 'DRAFT' as const,
      opensAt: new Date(input.opensAt),
      closesAt: new Date(input.closesAt),
      attemptDurationSeconds: input.attemptDurationSeconds,
      maxAttemptsPerStudent: input.maxAttemptsPerStudent,
      passcodeEnabled: input.passcodeEnabled,
      passcodeHash: passcode ? await argon2.hash(passcode) : null,
      passcodeVersion: passcode ? 1 : 0,
      rosterMode: input.rosterMode,
      resultReleaseMode: input.resultReleaseMode,
      antiCheatPolicyJson: input.antiCheatPolicy ? input.antiCheatPolicy as Prisma.InputJsonValue : Prisma.JsonNull,
      createdByAdminId: actorId,
    };
    const session = await prisma.$transaction(async (db) => {
      const created = await db.examSession.create({ data });
      if (input.rosterMode === 'SELECTED_STUDENTS') {
        await db.examSessionStudent.createMany({ data: [...new Set(input.selectedStudentIds ?? [])].map((studentId) => ({ examSessionId: created.id, studentId, isEligible: true })), skipDuplicates: true });
      }
      await db.auditEvent.create({ data: { actorAdminId: actorId, action: 'SESSION_CREATED', entityType: 'ExamSession', entityId: created.id } });
      return created;
    });
    return { session, ...(passcode ? { passcode } : {}) };
  }

  async saveDraft(actorId: string, id: string, input: SessionDraft) {
    const errors = validateSession(input);
    if (errors.length) throw new Error(errors.join(' '));
    await ensureSelectedStudentsAreEligible(input);
    const template = await prisma.examTemplateVersion.findUnique({ where: { id: input.templateVersionId }, include: { template: true } });
    if (!template?.publishedAt || template.template.subjectId !== input.subjectId) throw new Error('Izaberite objavljenu verziju šablona koja pripada ovom predmetu.');
    return prisma.$transaction(async (db) => {
      const current = await db.examSession.findUniqueOrThrow({ where: { id } });
      if (current.status !== 'DRAFT') throw new Error('Možete menjati samo test koji je još u radnoj verziji.');
      if (input.passcodeEnabled && !current.passcodeHash) throw new Error('Generišite šifru testa pre nego što uključite pristup pomoću šifre.');
      const session = await db.examSession.update({
        where: { id },
        data: {
          subjectId: input.subjectId,
          templateVersionId: input.templateVersionId,
          title: input.title.trim(),
          opensAt: new Date(input.opensAt),
          closesAt: new Date(input.closesAt),
          attemptDurationSeconds: input.attemptDurationSeconds,
          maxAttemptsPerStudent: input.maxAttemptsPerStudent,
          passcodeEnabled: input.passcodeEnabled,
          ...(input.passcodeEnabled ? {} : { passcodeHash: null }),
          rosterMode: input.rosterMode,
          resultReleaseMode: input.resultReleaseMode,
          antiCheatPolicyJson: input.antiCheatPolicy ? input.antiCheatPolicy as Prisma.InputJsonValue : Prisma.JsonNull,
        },
      });
      await db.examSessionStudent.deleteMany({ where: { examSessionId: id } });
      if (input.rosterMode === 'SELECTED_STUDENTS') {
        await db.examSessionStudent.createMany({ data: [...new Set(input.selectedStudentIds ?? [])].map((studentId) => ({ examSessionId: id, studentId, isEligible: true })), skipDuplicates: true });
      }
      await db.auditEvent.create({ data: { actorAdminId: actorId, action: 'SESSION_DRAFT_UPDATED', entityType: 'ExamSession', entityId: id } });
      return session;
    });
  }

  async schedule(actorId: string, id: string) {
    const session = await prisma.examSession.findUniqueOrThrow({ where: { id }, include: { templateVersion: { include: { template: true, rules: true } } } });
    if (session.status !== 'DRAFT') throw new Error('Možete zakazati samo test koji je još u radnoj verziji.');
    if (!session.templateVersion?.publishedAt || session.templateVersion.template.subjectId !== session.subjectId) throw new Error('Test mora koristiti objavljenu verziju šablona za isti predmet.');
    if (session.closesAt <= session.opensAt || session.attemptDurationSeconds <= 0) throw new Error('Vremenska podešavanja testa nisu ispravna.');
    const templateRules = rules(session.templateVersion.rules);
    const candidates = await candidateRows(session.subjectId);
    const draft: TemplateDraft = {
      subjectId: session.subjectId,
      name: session.templateVersion.template.name,
      shuffleQuestions: session.templateVersion.shuffleQuestions,
      shuffleOptions: session.templateVersion.shuffleOptions,
      rules: templateRules,
    };
    const validation = validateTemplateRules(draft, candidates);
    if (!validation.valid) throw new Error(validation.errors.join(' '));
    const frozenPool = templateRules.flatMap((rule) => candidates.filter((candidate) => matchesRule(candidate, rule)).map((candidate) => ({
      examSessionId: id,
      questionId: candidate.questionId,
      revisionId: candidate.revisionId,
      ruleOrderIndex: rule.orderIndex,
      pointsEach: rule.pointsEach,
    })));

    return prisma.$transaction(async (db) => {
      const current = await db.examSession.findUniqueOrThrow({ where: { id } });
      if (current.status !== 'DRAFT') throw new Error('Test je u međuvremenu već zakazan. Osvežite stranicu.');
      await db.examSessionCandidate.deleteMany({ where: { examSessionId: id } });
      await db.examSessionCandidate.createMany({ data: frozenPool });
      const updated = await db.examSession.update({ where: { id }, data: { status: 'SCHEDULED' } });
      await db.auditEvent.create({ data: { actorAdminId: actorId, action: 'SESSION_SCHEDULED', entityType: 'ExamSession', entityId: id, metadataJson: { candidateRows: frozenPool.length, templateVersionId: session.templateVersionId } } });
      return updated;
    });
  }

  async rotatePasscode(actorId: string, id: string) {
    const passcode = code();
    const session = await prisma.$transaction(async (db) => {
      const current = await db.examSession.findUniqueOrThrow({ where: { id } });
      if (current.status === 'ARCHIVED' || current.status === 'CLOSED') throw new Error('Šifru nije moguće promeniti za zatvoren ili arhiviran test.');
      const updated = await db.examSession.update({ where: { id }, data: { passcodeEnabled: true, passcodeHash: await argon2.hash(passcode), passcodeVersion: { increment: 1 } } });
      await db.auditEvent.create({ data: { actorAdminId: actorId, action: 'SESSION_PASSCODE_ROTATED', entityType: 'ExamSession', entityId: id, metadataJson: { passcodeVersion: current.passcodeVersion + 1 } } });
      return updated;
    });
    return { session, passcode };
  }

  async archive(actorId: string, id: string) {
    await prisma.$transaction(async (db) => {
      await db.examSession.update({ where: { id }, data: { status: 'ARCHIVED' } });
      await db.auditEvent.create({ data: { actorAdminId: actorId, action: 'SESSION_ARCHIVED', entityType: 'ExamSession', entityId: id } });
    });
  }
}
