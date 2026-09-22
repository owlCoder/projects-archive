export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'SHORT_TEXT' | 'LONG_TEXT';
export type QuestionOption = { id: string; text: string };
export type RubricCriterion = { id: string; label: string; points: number; guidance: string };
export type QuestionRubric = { criteria: RubricCriterion[]; notes?: string };
export type QuestionDraft = { subjectId: string; type: QuestionType; prompt: string; helperText?: string | undefined; topic: string; difficulty: number; points: number; options?: QuestionOption[] | undefined; correctOptionIds?: string[] | undefined; rubric?: QuestionRubric | undefined };
export function validateQuestion(input: QuestionDraft, publishing = false): string[] {
 const errors: string[] = [];
 if (!input.prompt.trim()) errors.push('Unesite tekst pitanja.');
 if (!input.topic.trim()) errors.push('Unesite oblast pitanja.');
 if (!Number.isInteger(input.difficulty) || input.difficulty < 1 || input.difficulty > 3) errors.push('Težina mora biti 1, 2 ili 3.');
 if (!(input.points > 0)) errors.push('Broj poena mora biti veći od nule.');
 const choice = input.type === 'SINGLE_CHOICE' || input.type === 'MULTIPLE_CHOICE';
 if (choice) {
  const options = input.options ?? [];
  const valid = options.filter(option => option.id.trim() && option.text.trim());
  if (valid.length < 2) errors.push('Pitanje sa ponuđenim odgovorima mora imati najmanje dve neprazne opcije.');
  const ids = options.map(option => option.id.trim()).filter(Boolean);
  if (new Set(ids).size !== ids.length) errors.push('Identifikatori ponuđenih odgovora moraju biti jedinstveni.');
  const texts = valid.map(option => option.text.trim().replace(/\\s+/g, ' ').toLocaleLowerCase());
  if (new Set(texts).size !== texts.length) errors.push('Tekstovi ponuđenih odgovora moraju biti jedinstveni.');
  const idSet = new Set(ids);
  const keys = input.correctOptionIds ?? [];
  if (keys.some(key => !idSet.has(key))) errors.push('Ključ ocenjivanja mora da upućuje na postojeće ponuđene odgovore.');
  if (new Set(keys).size !== keys.length) errors.push('Ključ ocenjivanja ne sme da sadrži duplikate.');
  const correct = keys.filter(key => idSet.has(key));
  if (input.type === 'SINGLE_CHOICE' && correct.length !== 1) errors.push('Pitanje sa jednim tačnim odgovorom mora imati tačno jednu označenu tačnu opciju.');
  if (input.type === 'MULTIPLE_CHOICE' && correct.length < 1) errors.push('Pitanje sa višestrukim izborom mora imati najmanje jednu tačnu opciju.');
 } else if (publishing) {
  const rubric = input.rubric;
  if (!rubric || !Array.isArray(rubric.criteria) || rubric.criteria.length === 0) errors.push('Tekstualno pitanje mora imati kriterijum ocenjivanja pre objavljivanja.');
  else if (rubric.criteria.some(criteria => !criteria.label.trim() || !criteria.guidance.trim() || !(criteria.points > 0))) errors.push('Svaki kriterijum mora imati naziv, smernice i pozitivan broj poena.');
 }
 return errors;
}
