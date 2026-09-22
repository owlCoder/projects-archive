import { exportAiJsonl,exportSessionResultsCsv,getAttemptReview,importAiJsonl,listReviewQueue,listSessionResults,releaseResults,saveTextReview } from '../infrastructure/prisma-grading.js';
export class ListReviewQueue { execute(filters:Parameters<typeof listReviewQueue>[0]){return listReviewQueue(filters);} }
export class GetAttemptReview { execute(attemptId:string){return getAttemptReview(attemptId);} }
export class SaveQuestionReview { execute(adminId:string,questionId:string,input:Parameters<typeof saveTextReview>[2]){return saveTextReview(adminId,questionId,input);} }
export class ExportAiReview { execute(){return exportAiJsonl();} }
export class ImportAiReview { execute(adminId:string,content:string){return importAiJsonl(adminId,content);} }
export class ListResults { execute(sessionId:string){return listSessionResults(sessionId);} }
export class ReleaseResults { execute(adminId:string,sessionId:string){return releaseResults(adminId,sessionId);} }
export class ExportResultsCsv { execute(sessionId:string){return exportSessionResultsCsv(sessionId);} }
