import type { QuestionDraft, QuestionPort, QuestionFilter } from '../domain/index.js';
export class ListQuestions { constructor(private readonly port: QuestionPort) {} execute(filter: QuestionFilter) { return this.port.list(filter); } }
export class GetQuestion { constructor(private readonly port: QuestionPort) {} execute(id: string) { return this.port.get(id); } }
export class CreateQuestion { constructor(private readonly port: QuestionPort) {} execute(actor: string, input: QuestionDraft) { return this.port.create(actor, input); } }
export class SaveQuestionDraft { constructor(private readonly port: QuestionPort) {} execute(actor: string, id: string, input: QuestionDraft) { return this.port.saveDraft(actor, id, input); } }
export class PublishQuestion { constructor(private readonly port: QuestionPort) {} execute(actor: string, id: string) { return this.port.publish(actor, id); } }
export class ArchiveQuestion { constructor(private readonly port: QuestionPort) {} execute(actor: string, id: string) { return this.port.archive(actor, id); } }
export class QuestionHistory { constructor(private readonly port: QuestionPort) {} execute(id: string) { return this.port.history(id); } }
