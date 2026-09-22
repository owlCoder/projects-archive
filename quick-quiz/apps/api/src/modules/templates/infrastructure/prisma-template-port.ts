import { Prisma } from '@prisma/client';
import { prisma } from '../../../infrastructure/prisma.js';
import { seededOrder } from '../../../domain/randomization.js';
import { selectVariant, validateTemplateRules, type Candidate, type TemplateDraft, type TemplateRule, type TemplatePort, type ValidationResult } from '../domain/index.js';

const ruleData = (rule: TemplateRule) => ({
  orderIndex: rule.orderIndex,
  count: rule.count,
  pointsEach: rule.pointsEach,
  topicFilter: rule.topicFilter?.trim() || null,
  questionTypesJson: rule.questionTypes ? rule.questionTypes as Prisma.InputJsonValue : Prisma.JsonNull,
  difficultyMin: rule.difficultyMin ?? null,
  difficultyMax: rule.difficultyMax ?? null,
  requiredTagsJson: rule.requiredTags ? rule.requiredTags as Prisma.InputJsonValue : Prisma.JsonNull,
  excludedTagsJson: rule.excludedTags ? rule.excludedTags as Prisma.InputJsonValue : Prisma.JsonNull,
});

const rulesFrom = (rules: Array<{ orderIndex: number; count: number; pointsEach: unknown; topicFilter: string | null; questionTypesJson: Prisma.JsonValue; difficultyMin: number | null; difficultyMax: number | null; requiredTagsJson: Prisma.JsonValue; excludedTagsJson: Prisma.JsonValue }>): TemplateRule[] => rules.map((rule) => ({
  orderIndex: rule.orderIndex,
  count: rule.count,
  pointsEach: Number(rule.pointsEach),
  ...(rule.topicFilter ? { topicFilter: rule.topicFilter } : {}),
  ...(Array.isArray(rule.questionTypesJson) ? { questionTypes: rule.questionTypesJson as TemplateRule['questionTypes'] } : {}),
  ...(rule.difficultyMin === null ? {} : { difficultyMin: rule.difficultyMin }),
  ...(rule.difficultyMax === null ? {} : { difficultyMax: rule.difficultyMax }),
  ...(Array.isArray(rule.requiredTagsJson) ? { requiredTags: rule.requiredTagsJson as string[] } : {}),
  ...(Array.isArray(rule.excludedTagsJson) ? { excludedTags: rule.excludedTagsJson as string[] } : {}),
}));

const candidateRows = async (subjectId: string): Promise<Candidate[]> => {
  const rows = await prisma.question.findMany({
    where: { subjectId, status: 'PUBLISHED', currentRevisionId: { not: null } },
    include: { revisions: { where: { publishedAt: { not: null } }, orderBy: { revisionNumber: 'desc' }, take: 1 } },
  });
  return rows.flatMap((row) => {
    const revision = row.revisions[0];
    if (!revision) return [];
    const tags = Array.isArray(revision.tagsJson) ? revision.tagsJson.filter((tag): tag is string => typeof tag === 'string') : [];
    return [{ questionId: row.id, revisionId: revision.id, topic: revision.topic, type: revision.type as Candidate['type'], difficulty: revision.difficulty, tags, points: Number(revision.defaultPoints), prompt: revision.prompt }];
  });
};

const draftFrom = (template: { subjectId: string; name: string; description: string | null; versions: Array<{ shuffleQuestions: boolean; shuffleOptions: boolean; rules: Parameters<typeof rulesFrom>[0] }> }): TemplateDraft => {
  const version = template.versions[0];
  if (!version) throw new Error('Šablon nema nijednu verziju.');
  return {
    subjectId: template.subjectId,
    name: template.name,
    ...(template.description ? { description: template.description } : {}),
    shuffleQuestions: version.shuffleQuestions,
    shuffleOptions: version.shuffleOptions,
    rules: rulesFrom(version.rules),
  };
};

export class PrismaTemplatePort implements TemplatePort {
  async list(filter: { search?: string; subjectId?: string; status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' } = {}) {
    const rows = await prisma.examTemplate.findMany({
      where: {
        ...(filter.subjectId ? { subjectId: filter.subjectId } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.search ? { name: { contains: filter.search, mode: 'insensitive' } } : {}),
      },
      include: { subject: true, versions: { orderBy: { versionNumber: 'desc' }, take: 1, include: { rules: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => ({ ...row, currentVersion: row.versions[0] ?? null }));
  }

  async get(id: string) {
    const row = await prisma.examTemplate.findUnique({ where: { id }, include: { subject: true, versions: { orderBy: { versionNumber: 'desc' }, include: { rules: true } } } });
    return row ? { ...row, currentVersion: row.versions[0] ?? null, draft: draftFrom(row) } : null;
  }

  async create(actorId: string, input: TemplateDraft) {
    const validation = validateTemplateRules(input, await candidateRows(input.subjectId));
    if (!validation.valid) throw new Error(validation.errors.join(' '));
    return prisma.$transaction(async (db) => {
      const template = await db.examTemplate.create({
        data: {
          subjectId: input.subjectId,
          name: input.name.trim(),
          description: input.description?.trim() || null,
          createdByAdminId: actorId,
          versions: { create: { versionNumber: 1, questionCount: validation.questionCount, maxScore: validation.maxScore, shuffleQuestions: input.shuffleQuestions, shuffleOptions: input.shuffleOptions, createdByAdminId: actorId, rules: { create: input.rules.map(ruleData) } } },
        },
        include: { versions: { include: { rules: true } } },
      });
      await db.auditEvent.create({ data: { actorAdminId: actorId, action: 'TEMPLATE_CREATED', entityType: 'ExamTemplate', entityId: template.id } });
      return template;
    });
  }

  async saveDraft(actorId: string, id: string, input: TemplateDraft) {
    const validation = validateTemplateRules(input, await candidateRows(input.subjectId));
    if (!validation.valid) throw new Error(validation.errors.join(' '));
    return prisma.$transaction(async (db) => {
      const template = await db.examTemplate.findUniqueOrThrow({ where: { id }, include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } } });
      if (template.status === 'ARCHIVED') throw new Error('Arhivirani šablon nije moguće menjati.');
      if (template.subjectId !== input.subjectId) throw new Error('Predmet šablona nije moguće promeniti nakon kreiranja.');
      const current = template.versions[0];
      if (!current) throw new Error('Šablon nema nijednu verziju.');
      const version = current.publishedAt
        ? await db.examTemplateVersion.create({ data: { examTemplateId: id, versionNumber: current.versionNumber + 1, questionCount: validation.questionCount, maxScore: validation.maxScore, shuffleQuestions: input.shuffleQuestions, shuffleOptions: input.shuffleOptions, createdByAdminId: actorId, rules: { create: input.rules.map(ruleData) } } })
        : await db.examTemplateVersion.update({ where: { id: current.id }, data: { questionCount: validation.questionCount, maxScore: validation.maxScore, shuffleQuestions: input.shuffleQuestions, shuffleOptions: input.shuffleOptions, rules: { deleteMany: {}, create: input.rules.map(ruleData) } } });
      await db.examTemplate.update({ where: { id }, data: { name: input.name.trim(), description: input.description?.trim() || null } });
      await db.auditEvent.create({ data: { actorAdminId: actorId, action: 'TEMPLATE_DRAFT_SAVED', entityType: 'ExamTemplate', entityId: id, metadataJson: { versionNumber: version.versionNumber } } });
      return version;
    });
  }

  async validate(id: string, input?: TemplateDraft): Promise<ValidationResult> {
    const template = await prisma.examTemplate.findUniqueOrThrow({ where: { id }, include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1, include: { rules: true } } } });
    const draft = input ?? draftFrom(template);
    return validateTemplateRules(draft, await candidateRows(template.subjectId));
  }

  async publish(actorId: string, id: string) {
    const validation = await this.validate(id);
    if (!validation.valid) throw new Error(validation.errors.join(' '));
    return prisma.$transaction(async (db) => {
      const template = await db.examTemplate.findUniqueOrThrow({ where: { id }, include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } } });
      if (template.status === 'ARCHIVED') throw new Error('Arhivirani šablon nije moguće objaviti.');
      const version = template.versions[0];
      if (!version) throw new Error('Šablon nema nijednu verziju.');
      const now = new Date();
      if (!version.publishedAt) await db.examTemplateVersion.update({ where: { id: version.id }, data: { publishedAt: now } });
      const result = await db.examTemplate.update({ where: { id }, data: { status: 'PUBLISHED', currentVersionId: version.id } });
      await db.auditEvent.create({ data: { actorAdminId: actorId, action: 'TEMPLATE_VERSION_PUBLISHED', entityType: 'ExamTemplateVersion', entityId: version.id, metadataJson: { templateId: id, versionNumber: version.versionNumber } } });
      return result;
    });
  }

  async archive(actorId: string, id: string) {
    await prisma.$transaction(async (db) => {
      await db.examTemplate.update({ where: { id }, data: { status: 'ARCHIVED' } });
      await db.auditEvent.create({ data: { actorAdminId: actorId, action: 'TEMPLATE_ARCHIVED', entityType: 'ExamTemplate', entityId: id } });
    });
  }

  async preview(id: string, seeds = ['variant-a', 'variant-b', 'variant-c']) {
    const template = await prisma.examTemplate.findUniqueOrThrow({ where: { id }, include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1, include: { rules: true } } } });
    const version = template.versions[0];
    if (!version) throw new Error('Šablon nema nijednu verziju.');
    const draft = draftFrom(template);
    const candidates = await candidateRows(template.subjectId);
    return seeds.slice(0, 3).map((seed) => {
      const selections = selectVariant(draft.rules, candidates, seed);
      if (!selections) return { seed, versionNumber: version.versionNumber, questions: [] };
      const assigned = selections.flatMap(({ rule, candidates: selected }) => selected.map((candidate) => ({ candidate, points: rule.pointsEach, ruleOrderIndex: rule.orderIndex })));
      const ordered = version.shuffleQuestions ? seededOrder(assigned, `${seed}:question-order`) : assigned.sort((left, right) => left.ruleOrderIndex - right.ruleOrderIndex || left.candidate.questionId.localeCompare(right.candidate.questionId));
      return {
        seed,
        versionNumber: version.versionNumber,
        questions: ordered.map((entry, index) => ({ orderIndex: index, questionId: entry.candidate.questionId, revisionId: entry.candidate.revisionId, prompt: entry.candidate.prompt, topic: entry.candidate.topic, type: entry.candidate.type, difficulty: entry.candidate.difficulty, points: entry.points })),
      };
    });
  }
}
