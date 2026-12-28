export type Admin = { id: string; email: string; displayName?: string | null; role?: 'ADMIN' | 'ASSISTANT' };
export type Subject = { id: string; code: string; name: string; description?: string | null; isActive: boolean; updatedAt: string; _count?: { students: number } };
export type Enrollment = { id: string; isActive: boolean; subject: Subject };
export type Student = { id: string; indexDisplay: string; indexCanonical: string; firstName?: string | null; lastName?: string | null; enrollments: Enrollment[] };
export type RosterEntry = { id: string; student: Student };
export type CsvRow = { row: number; index: string; firstName?: string; lastName?: string; status: 'READY' | 'INVALID' | 'DUPLICATE_IN_FILE' | 'EXISTING_STUDENT' | 'ALREADY_ENROLLED'; messages: string[] };
