import { api } from '../../../shared/api/client.js';
export type SessionDraft={subjectId:string;templateVersionId:string;title:string;opensAt:string;closesAt:string;attemptDurationSeconds:number;maxAttemptsPerStudent:number;passcodeEnabled:boolean;rosterMode:'ALL_ACTIVE_ENROLLMENTS'|'SELECTED_STUDENTS';selectedStudentIds?:string[];resultReleaseMode:'HIDDEN'|'SCORE_ONLY'|'FULL_REVIEW'};
export type SessionRecord={id:string;title:string;status:string;opensAt:string;attemptDurationSeconds:number;subject?:{code:string}};
export type SessionCreateResult={session:SessionRecord;passcode?:string};
export const listSessions=()=>api<SessionRecord[]>('/api/v1/admin/sessions');
export const getSession=(id:string)=>api<SessionRecord>(`/api/v1/admin/sessions/${id}`);
export const createSession=(draft:SessionDraft)=>api<SessionCreateResult>('/api/v1/admin/sessions',{method:'POST',body:JSON.stringify(draft)});
export const scheduleSession=(id:string)=>api<SessionRecord>(`/api/v1/admin/sessions/${id}/schedule`,{method:'POST',body:'{}'});
export const rotateSessionPasscode=(id:string)=>api<{passcode:string;session:SessionRecord}>(`/api/v1/admin/sessions/${id}/passcode/rotate`,{method:'POST',body:'{}'});
