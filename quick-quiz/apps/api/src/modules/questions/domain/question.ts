export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'SHORT_TEXT' | 'LONG_TEXT';
export type QuestionOption = { id: string; text: string };
export type RubricCriterion = { id: string; label: string; points: number; guidance: string };
export type QuestionRubric = { criteria: RubricCriterion[]; notes?: string };
export type QuestionDraft = { subjectId: string; type: QuestionType; prompt: string; helperText?: string | undefined; topic: string; difficulty: number; points: number; options?: QuestionOption[] | undefined; correctOptionIds?: string[] | undefined; rubric?: QuestionRubric | undefined };
export function validateQuestion(input: QuestionDraft, publishing = false): string[] {
 const errors: string[] = [];
 if (!input.prompt.trim()) errors.push('Prompt is required.');
 if (!input.topic.trim()) errors.push('Topic is required.');
 if (!Number.isInteger(input.difficulty) || input.difficulty < 1 || input.difficulty > 3) errors.push('Difficulty must be 1, 2 or 3.');
 if (!(input.points > 0)) errors.push('Points must be positive.');
 const choice = input.type === 'SINGLE_CHOICE' || input.type === 'MULTIPLE_CHOICE';
 if (choice) {
  const options = input.options ?? [];
  const valid = options.filter(option => option.id.trim() && option.text.trim());
  if (valid.length < 2) errors.push('Choice questions need at least two non-empty options.');
  const ids = options.map(option => option.id.trim()).filter(Boolean);
  if (new Set(ids).size !== ids.length) errors.push('Option IDs must be unique.');
  const texts = valid.map(option => option.text.trim().replace(/\\s+/g, ' ').toLocaleLowerCase());
  if (new Set(texts).size !== texts.length) errors.push('Option texts must be unique.');
  const idSet = new Set(ids);
  const keys = input.correctOptionIds ?? [];
  if (keys.some(key => !idSet.has(key))) errors.push('Grading keys must reference existing option IDs.');
  if (new Set(keys).size !== keys.length) errors.push('Grading keys must be unique.');
  const correct = keys.filter(key => idSet.has(key));
  if (input.type === 'SINGLE_CHOICE' && correct.length !== 1) errors.push('Single-choice questions need exactly one correct option.');
  if (input.type === 'MULTIPLE_CHOICE' && correct.length < 1) errors.push('Multiple-choice questions need at least one correct option.');
 } else if (publishing) {
  const rubric = input.rubric;
  if (!rubric || !Array.isArray(rubric.criteria) || rubric.criteria.length === 0) errors.push('Text questions need a grading rubric before publishing.');
  else if (rubric.criteria.some(criteria => !criteria.label.trim() || !criteria.guidance.trim() || !(criteria.points > 0))) errors.push('Every rubric criterion needs guidance and positive points.');
 }
 return errors;
}
