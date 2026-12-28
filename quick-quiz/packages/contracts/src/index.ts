import { z } from 'zod';
export const questionTypeSchema = z.enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'SHORT_TEXT', 'LONG_TEXT']);
export const answerPayloadSchema = z.object({ clientRevision: z.number().int().nonnegative(), answer: z.object({ selectedOptionId: z.string().optional(), selectedOptionIds: z.array(z.string()).optional(), text: z.string().max(20000).optional() }) });
export const discoverySchema = z.object({ index: z.string().min(2).max(40) });
export const errorEnvelopeSchema = z.object({ error: z.object({ code: z.string(), message: z.string(), requestId: z.string(), details: z.unknown().nullable() }) });
export type QuestionType = z.infer<typeof questionTypeSchema>;
export type AnswerPayload = z.infer<typeof answerPayloadSchema>;
