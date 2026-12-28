import { parse } from 'csv-parse/sync';
import { normalizeStudentIndex } from '../../../domain/student-index.js';
import { prisma } from '../../../infrastructure/prisma.js';
import type { CsvRow, StudentPort } from '../domain/student-port.js';

type Parsed = { row: number; index: string; firstName: string; lastName: string };

const parseCsv = (csv: string): Parsed[] => {
  const records = parse(csv.replace(/^\uFEFF/, ''), {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: false,
    trim: false,
    bom: true,
  });
  return (records as Record<string, unknown>[]).map((record, index) => ({
    row: index + 2,
    index: String(record.index ?? '').trim(),
    firstName: String(record.firstName ?? '').trim(),
    lastName: String(record.lastName ?? '').trim(),
  }));
};

export class PrismaStudentPort implements StudentPort {
  async list(search?: string, subjectId?: string) {
    const base = {
      include: { enrollments: { include: { subject: true } } },
      orderBy: { indexCanonical: 'asc' } as const,
    };
    const where = {
      ...(subjectId ? { enrollments: { some: { subjectId, isActive: true } } } : {}),
      ...(search ? {
        OR: [
          { indexCanonical: { contains: search, mode: 'insensitive' as const } },
          { firstName: { contains: search, mode: 'insensitive' as const } },
          { lastName: { contains: search, mode: 'insensitive' as const } },
        ],
      } : {}),
    };
    return prisma.student.findMany({ ...base, where });
  }

  async get(id: string) {
    return prisma.student.findUnique({ where: { id }, include: { enrollments: { include: { subject: true } } } });
  }

  async save(actor: string, input: { index: string; firstName?: string; lastName?: string }, id?: string) {
    const canonical = normalizeStudentIndex(input.index);
    const student = id
      ? await prisma.student.update({
          where: { id },
          data: {
            indexCanonical: canonical,
            indexDisplay: input.index.trim(),
            firstName: input.firstName?.trim() || null,
            lastName: input.lastName?.trim() || null,
          },
        })
      : await prisma.student.create({
          data: {
            indexCanonical: canonical,
            indexDisplay: input.index.trim(),
            firstName: input.firstName?.trim() || null,
            lastName: input.lastName?.trim() || null,
          },
        });
    await prisma.auditEvent.create({
      data: {
        actorAdminId: actor,
        action: id ? 'STUDENT_UPDATED' : 'STUDENT_CREATED',
        entityType: 'Student',
        entityId: student.id,
      },
    });
    return student;
  }

  async enroll(actor: string, studentId: string, subjectId: string) {
    const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
    if (!subject?.isActive) throw new Error('Subject is not active.');
    const existing = await prisma.enrollment.findUnique({ where: { subjectId_studentId: { subjectId, studentId } } });
    if (existing?.isActive) throw new Error('Student is already enrolled in this subject.');
    const enrollment = existing
      ? await prisma.enrollment.update({ where: { id: existing.id }, data: { isActive: true } })
      : await prisma.enrollment.create({ data: { subjectId, studentId } });
    await prisma.auditEvent.create({
      data: { actorAdminId: actor, action: 'ENROLLMENT_ADDED', entityType: 'Enrollment', entityId: enrollment.id },
    });
    return enrollment;
  }

  async removeEnrollment(actor: string, studentId: string, subjectId: string) {
    const enrollment = await prisma.enrollment.update({
      where: { subjectId_studentId: { subjectId, studentId } },
      data: { isActive: false },
    });
    await prisma.auditEvent.create({
      data: { actorAdminId: actor, action: 'ENROLLMENT_REMOVED', entityType: 'Enrollment', entityId: enrollment.id },
    });
  }

  async roster(subjectId: string) {
    return prisma.enrollment.findMany({
      where: { subjectId, isActive: true },
      include: { student: true },
      orderBy: { student: { indexCanonical: 'asc' } },
    });
  }

  async classify(subjectId: string, csv: string): Promise<{ rows: CsvRow[]; parsed: Parsed[] }> {
    let parsed: Parsed[];
    try {
      parsed = parseCsv(csv);
    } catch {
      return {
        rows: [{ row: 0, index: '', status: 'INVALID', messages: ['CSV is malformed. Expected index,firstName,lastName columns.'] }],
        parsed: [],
      };
    }

    const canonicalIndexes = parsed
      .map((row) => {
        try { return normalizeStudentIndex(row.index); } catch { return ''; }
      })
      .filter(Boolean);
    const existing = await prisma.student.findMany({
      where: { indexCanonical: { in: canonicalIndexes } },
      include: { enrollments: { where: { subjectId, isActive: true } }, },
    });
    const byIndex = new Map(existing.map((student) => [student.indexCanonical, student]));
    const seen = new Set<string>();
    const rows = parsed.map((row) => {
      let canonical: string;
      try {
        canonical = normalizeStudentIndex(row.index);
      } catch {
        return { row: row.row, index: row.index, firstName: row.firstName, lastName: row.lastName, status: 'INVALID', messages: ['Student index is invalid.'] } as CsvRow;
      }
      if (!row.firstName || !row.lastName) {
        return { row: row.row, index: row.index, firstName: row.firstName, lastName: row.lastName, status: 'INVALID', messages: ['First name and last name are required.'] } as CsvRow;
      }
      if (seen.has(canonical)) {
        return { row: row.row, index: row.index, firstName: row.firstName, lastName: row.lastName, status: 'DUPLICATE_IN_FILE', messages: ['Duplicate index in this file.'] } as CsvRow;
      }
      seen.add(canonical);
      const student = byIndex.get(canonical);
      if (student?.enrollments.length) {
        return { row: row.row, index: row.index, firstName: row.firstName, lastName: row.lastName, status: 'ALREADY_ENROLLED', messages: ['Student is already in this roster.'] } as CsvRow;
      }
      if (student) {
        return { row: row.row, index: row.index, firstName: row.firstName, lastName: row.lastName, status: 'EXISTING_STUDENT', messages: ['Existing student will be enrolled.'] } as CsvRow;
      }
      return { row: row.row, index: row.index, firstName: row.firstName, lastName: row.lastName, status: 'READY', messages: [] } as CsvRow;
    });
    return { rows, parsed };
  }

  async previewCsv(subjectId: string, csv: string): Promise<CsvRow[]> {
    return (await this.classify(subjectId, csv)).rows;
  }

  async confirmCsv(actor: string, subjectId: string, csv: string) {
    // Classification intentionally happens before opening the transaction. With a
    // single-connection serverless pool, calling the root Prisma client from inside
    // an interactive transaction would wait on the connection already held by that
    // same transaction and can deadlock.
    const classification = await this.classify(subjectId, csv);

    return prisma.$transaction(async (db) => {
      let enrolled = 0;
      let already = 0;
      let invalid = 0;
      for (const row of classification.rows) {
        if (row.status === 'INVALID' || row.status === 'DUPLICATE_IN_FILE') {
          invalid += 1;
          continue;
        }
        const parsed = classification.parsed.find((candidate) => candidate.row === row.row)!;
        const canonical = normalizeStudentIndex(parsed.index);
        const student = await db.student.upsert({
          where: { indexCanonical: canonical },
          update: {},
          create: {
            indexCanonical: canonical,
            indexDisplay: parsed.index,
            firstName: parsed.firstName,
            lastName: parsed.lastName,
          },
        });
        const existing = await db.enrollment.findUnique({
          where: { subjectId_studentId: { subjectId, studentId: student.id } },
        });
        if (existing?.isActive) {
          already += 1;
          continue;
        }
        if (existing) await db.enrollment.update({ where: { id: existing.id }, data: { isActive: true } });
        else await db.enrollment.create({ data: { subjectId, studentId: student.id } });
        enrolled += 1;
      }
      await db.auditEvent.create({
        data: {
          actorAdminId: actor,
          action: 'ROSTER_CSV_IMPORTED',
          entityType: 'Subject',
          entityId: subjectId,
          metadataJson: { enrolled, already, invalid },
        },
      });
      return { enrolled, already, invalid };
    });
  }
}
