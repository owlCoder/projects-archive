import { validateQuestion, type QuestionDraft, type QuestionOption, type QuestionPort, type QuestionRubric, type QuestionType } from '../domain/index.js';

type RawOption = { id?: unknown; text?: unknown; correct?: unknown };
type RawCriterion = { id?: unknown; label?: unknown; points?: unknown; guidance?: unknown };
type RawQuestion = {
  type?: unknown;
  prompt?: unknown;
  helperText?: unknown;
  topic?: unknown;
  difficulty?: unknown;
  points?: unknown;
  options?: unknown;
  correctOptionIds?: unknown;
  rubric?: unknown;
};
export type QuestionImportRow = { row: number; status: 'READY' | 'INVALID'; messages: string[]; preview: { type: string; prompt: string; topic: string; difficulty: number; points: number } };

const types = new Set<QuestionType>(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'SHORT_TEXT', 'LONG_TEXT']);
const asText = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const asNumber = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? value : Number(value) || fallback;

function normalizeRubric(value: unknown): QuestionRubric | undefined {
  const source = Array.isArray(value) ? value : value && typeof value === 'object' && Array.isArray((value as { criteria?: unknown }).criteria) ? (value as { criteria: unknown[] }).criteria : [];
  if (!source.length) return undefined;
  return {
    criteria: source.map((raw, index) => {
      const item = (raw ?? {}) as RawCriterion;
      return { id: asText(item.id) || `kriterijum-${index + 1}`, label: asText(item.label), points: asNumber(item.points, 0), guidance: asText(item.guidance) };
    }),
  };
}

function normalizeQuestion(subjectId: string, raw: RawQuestion): QuestionDraft {
  const type = asText(raw.type) as QuestionType;
  const rawOptions = Array.isArray(raw.options) ? raw.options as RawOption[] : [];
  const options: QuestionOption[] = rawOptions.map((option, index) => ({ id: asText(option.id) || `opcija-${index + 1}`, text: asText(option.text) }));
  const explicitCorrect = Array.isArray(raw.correctOptionIds) ? raw.correctOptionIds.map(String) : [];
  const inferredCorrect = rawOptions.flatMap((option, index) => option.correct === true ? [options[index]!.id] : []);
  return {
    subjectId,
    type,
    prompt: asText(raw.prompt),
    ...(asText(raw.helperText) ? { helperText: asText(raw.helperText) } : {}),
    topic: asText(raw.topic),
    difficulty: asNumber(raw.difficulty, 0),
    points: asNumber(raw.points, 0),
    ...(type === 'SINGLE_CHOICE' || type === 'MULTIPLE_CHOICE' ? { options, correctOptionIds: explicitCorrect.length ? explicitCorrect : inferredCorrect } : {}),
    ...(type === 'SHORT_TEXT' || type === 'LONG_TEXT' ? { rubric: normalizeRubric(raw.rubric) } : {}),
  };
}

function parsePayload(subjectId: string, content: string) {
  let parsed: unknown;
  try { parsed = JSON.parse(content); } catch { throw new Error('JSON nije ispravan.'); }
  const list = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' && Array.isArray((parsed as { questions?: unknown }).questions) ? (parsed as { questions: unknown[] }).questions : null;
  if (!list) throw new Error('JSON mora biti niz pitanja ili objekat sa poljem "questions".');
  if (!list.length) throw new Error('JSON ne sadrži pitanja.');
  return list.map((raw) => normalizeQuestion(subjectId, (raw ?? {}) as RawQuestion));
}

export class PreviewQuestionImport {
  constructor(private readonly port: QuestionPort) {}
  async execute(subjectId: string, content: string) {
    // The port dependency keeps the workflow aligned with question application composition; preview itself is pure validation.
    void this.port;
    const drafts = parsePayload(subjectId, content);
    const rows: QuestionImportRow[] = drafts.map((draft, index) => {
      const messages = !types.has(draft.type) ? ['Nepoznat tip pitanja.'] : validateQuestion(draft, true);
      return { row: index + 1, status: messages.length ? 'INVALID' : 'READY', messages, preview: { type: draft.type, prompt: draft.prompt, topic: draft.topic, difficulty: draft.difficulty, points: draft.points } };
    });
    return { rows, summary: { total: rows.length, ready: rows.filter((row) => row.status === 'READY').length, invalid: rows.filter((row) => row.status === 'INVALID').length } };
  }
}

export class ConfirmQuestionImport {
  constructor(private readonly port: QuestionPort) {}
  async execute(actorId: string, subjectId: string, content: string, publish: boolean) {
    const drafts = parsePayload(subjectId, content);
    const errors = drafts.map((draft, index) => ({ row: index + 1, messages: !types.has(draft.type) ? ['Nepoznat tip pitanja.'] : validateQuestion(draft, true) })).filter((row) => row.messages.length);
    if (errors.length) throw new Error(`Uvoz nije izvršen: ${errors.map((row) => `red ${row.row}: ${row.messages.join(' ')}`).join(' | ')}`);
    const created: Array<{ id: string }> = [];
    for (const draft of drafts) {
      const question = await this.port.create(actorId, draft) as { id: string };
      if (publish) await this.port.publish(actorId, question.id);
      created.push({ id: question.id });
    }
    return { imported: created.length, published: publish ? created.length : 0, questionIds: created.map((item) => item.id) };
  }
}
