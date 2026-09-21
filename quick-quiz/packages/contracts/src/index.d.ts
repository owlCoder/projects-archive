import { z } from 'zod';
export declare const questionTypeSchema: z.ZodEnum<{
    LONG_TEXT: "LONG_TEXT";
    MULTIPLE_CHOICE: "MULTIPLE_CHOICE";
    SHORT_TEXT: "SHORT_TEXT";
    SINGLE_CHOICE: "SINGLE_CHOICE";
}>;
export declare const answerPayloadSchema: z.ZodObject<{
    clientRevision: z.ZodNumber;
    answer: z.ZodObject<{
        selectedOptionId: z.ZodOptional<z.ZodString>;
        selectedOptionIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
        text: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
}, z.core.$strip>;
export declare const discoverySchema: z.ZodObject<{
    index: z.ZodString;
}, z.core.$strip>;
export declare const errorEnvelopeSchema: z.ZodObject<{
    error: z.ZodObject<{
        code: z.ZodString;
        message: z.ZodString;
        requestId: z.ZodString;
        details: z.ZodNullable<z.ZodUnknown>;
    }, z.core.$strip>;
}, z.core.$strip>;
export type QuestionType = z.infer<typeof questionTypeSchema>;
export type AnswerPayload = z.infer<typeof answerPayloadSchema>;
//# sourceMappingURL=index.d.ts.map