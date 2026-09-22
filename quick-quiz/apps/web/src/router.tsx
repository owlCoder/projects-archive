import { useEffect, useState } from 'react';
import { Outlet, createRootRoute, createRoute, createRouter, RouterProvider, useNavigate, useParams, useRouterState } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LoadingState } from '@tapizlabs/ui';
import { getCurrentAdmin, logoutAdmin } from './features/admin-auth/api/auth-api.js';
import { LoginForm } from './features/admin-auth/components/login-form.js';
import { CmsShell, type CmsSection } from './widgets/cms-shell.js';
import { PredmetDetailPage, PredmetsPage } from './pages/cms-pages.js';
import { OverviewV2 } from './pages/overview-v2.js';
import { StudentsDirectoryPage, StudentDossierPage } from './pages/students-directory-page.js';
import { QuestionBankPage } from './pages/question-bank-page.js';
import { QuestionBankHubPage } from './pages/question-bank-hub-page.js';
import { QuestionImportPage } from './pages/question-import-page.js';
import { ŠablonsPage } from './pages/templates-page.js';
import { SessionsHubPage } from './pages/sessions-hub-page.js';
import { SessionsPage } from './pages/sessions-page.js';
import { SessionMonitorPage } from './pages/session-monitor-page.js';
import { AttemptReviewPage, GradingPage } from './pages/grading-pages.js';
import { ResultsHubPage } from './pages/results-hub-page.js';
import { SessionResultsV2 } from './pages/session-results-v2.js';
import { AuditPage } from './pages/audit-page.js';
import { StudentAppV2 } from './pages/student-app-v2.js';
import { PublicResultsPage } from './pages/public-results-page.js';
import type { Admin } from './shared/api/types.js';

function AdminLogin() {
  const navigate = useNavigate();
  const current = useQuery({ queryKey: ['admin'], queryFn: getCurrentAdmin, retry: false });
  useEffect(() => { if (current.data) void navigate({ to: '/admin' }); }, [current.data, navigate]);
  return <LoginForm onSuccess={() => void navigate({ to: '/admin' })} />;
}

function AdminLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const current = useQuery({ queryKey: ['admin'], queryFn: getCurrentAdmin, retry: false });
  const [theme, setTheme] = useState(localStorage.getItem('qq-theme') ?? 'light');
  const matches = useRouterState({ select: (state) => state.matches });
  const leaf = matches[matches.length - 1]?.routeId ?? '';
  const section: CmsSection = leaf.includes('subjects') ? 'subjects' : leaf.includes('students') ? 'students' : leaf.includes('questions') ? 'questions' : leaf.includes('templates') ? 'templates' : leaf.includes('sessions') ? 'sessions' : leaf.includes('grading') ? 'grading' : leaf.includes('results') ? 'results' : leaf.includes('audit') ? 'audit' : 'overview';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('qq-theme', theme);
  }, [theme]);
  useEffect(() => { if (current.isError) void navigate({ to: '/admin/login', replace: true }); }, [current.isError, navigate]);

  if (current.isLoading) return <div className="app-loading"><LoadingState message="Učitavanje administracije…" /></div>;
  if (current.isError) return null;
  const admin = current.data as Admin;
  return (
    <CmsShell
      admin={admin}
      section={section}
      theme={theme}
      onTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}
      onNavigate={(next) => void navigate({ to: next === 'overview' ? '/admin' : `/admin/${next}` as never })}
      onLogout={async () => { await logoutAdmin(); queryClient.removeQueries({ queryKey: ['admin'] }); await navigate({ to: '/admin/login' }); }}
    >
      <Outlet />
    </CmsShell>
  );
}

function PredmetsRoute() { const navigate = useNavigate(); return <PredmetsPage onOpen={(id) => void navigate({ to: '/admin/subjects/$subjectId', params: { subjectId: id } })} />; }
function PredmetRoute() { const navigate = useNavigate(); const { subjectId } = useParams({ strict: false }) as { subjectId: string }; return <PredmetDetailPage subjectId={subjectId} onBack={() => void navigate({ to: '/admin/subjects' })} />; }
function StudentsRoute() { const navigate = useNavigate(); return <StudentsDirectoryPage onOpen={(id) => void navigate({ to: '/admin/students/$studentId', params: { studentId: id } })} />; }
function StudentRoute() { const navigate = useNavigate(); const { studentId } = useParams({ strict: false }) as { studentId: string }; return <StudentDossierPage studentId={studentId} onBack={() => void navigate({ to: '/admin/students' })} onOpenAttempt={(attemptId) => void navigate({ to: '/admin/grading/$attemptId', params: { attemptId } })} />; }
function PitanjaRoute() { const navigate = useNavigate(); return <QuestionBankHubPage onOpen={(id) => void navigate({ to: id === 'new' ? '/admin/questions/new' : '/admin/questions/$questionId', ...(id === 'new' ? {} : { params: { questionId: id } }) } as never)} />; }
function QuestionImportRoute() { return <QuestionImportPage />; }
function QuestionNewRoute() { const navigate = useNavigate(); return <QuestionBankPage questionId="new" onOpen={(id) => void navigate({ to: id ? '/admin/questions/$questionId' : '/admin/questions', ...(id ? { params: { questionId: id } } : {}) } as never)} />; }
function QuestionDetailRoute() { const navigate = useNavigate(); const { questionId } = useParams({ strict: false }) as { questionId: string }; return <QuestionBankPage questionId={questionId} onOpen={(id) => void navigate({ to: id ? '/admin/questions/$questionId' : '/admin/questions', ...(id ? { params: { questionId: id } } : {}) } as never)} />; }
function ŠablonsRoute() { return <ŠablonsPage />; }
function ŠablonNewRoute() { return <ŠablonsPage templateId="new" />; }
function ŠablonDetailRoute() { const { templateId } = useParams({ strict: false }) as { templateId: string }; return <ŠablonsPage templateId={templateId} />; }
function SessionsRoute() { return <SessionsHubPage />; }
function SessionNewRoute() { return <SessionsPage sessionId="new" />; }
function SessionDetailRoute() { const { sessionId } = useParams({ strict: false }) as { sessionId: string }; return <SessionsPage sessionId={sessionId} />; }
function SessionMonitorRoute() { const { sessionId } = useParams({ strict: false }) as { sessionId: string }; return <SessionMonitorPage sessionId={sessionId} />; }
function GradingRoute() { return <GradingPage />; }
function AttemptReviewRoute() { const { attemptId } = useParams({ strict: false }) as { attemptId: string }; return <AttemptReviewPage attemptId={attemptId} />; }
function ResultsRoute() { return <ResultsHubPage />; }
function SessionResultsRoute() { const { sessionId } = useParams({ strict: false }) as { sessionId: string }; return <SessionResultsV2 sessionId={sessionId} />; }
function AuditRoute() { return <AuditPage />; }
function PublicResultsRoute() { const { subjectCode, sessionSlug } = useParams({ strict: false }) as { subjectCode: string; sessionSlug: string }; return <PublicResultsPage subjectCode={subjectCode} sessionSlug={sessionSlug} />; }

const rootRoute = createRootRoute({ component: () => <Outlet /> });
const studentRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: StudentAppV2 });
const publicResultsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/$subjectCode/$sessionSlug/rezultati', component: PublicResultsRoute });
const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: '/admin/login', component: AdminLogin });
const adminRoute = createRoute({ getParentRoute: () => rootRoute, path: '/admin', component: AdminLayout });
const adminIndexRoute = createRoute({ getParentRoute: () => adminRoute, path: '/', component: OverviewV2 });
const subjectsRoute = createRoute({ getParentRoute: () => adminRoute, path: '/subjects', component: PredmetsRoute });
const subjectDetailRoute = createRoute({ getParentRoute: () => adminRoute, path: '/subjects/$subjectId', component: PredmetRoute });
const studentsRoute = createRoute({ getParentRoute: () => adminRoute, path: '/students', component: StudentsRoute });
const studentDetailRoute = createRoute({ getParentRoute: () => adminRoute, path: '/students/$studentId', component: StudentRoute });
const questionsRoute = createRoute({ getParentRoute: () => adminRoute, path: '/questions', component: PitanjaRoute });
const questionImportRoute = createRoute({ getParentRoute: () => adminRoute, path: '/questions/import', component: QuestionImportRoute });
const questionNewRoute = createRoute({ getParentRoute: () => adminRoute, path: '/questions/new', component: QuestionNewRoute });
const questionDetailRoute = createRoute({ getParentRoute: () => adminRoute, path: '/questions/$questionId', component: QuestionDetailRoute });
const templatesRoute = createRoute({ getParentRoute: () => adminRoute, path: '/templates', component: ŠablonsRoute });
const templatesNewRoute = createRoute({ getParentRoute: () => adminRoute, path: '/templates/new', component: ŠablonNewRoute });
const templateDetailRoute = createRoute({ getParentRoute: () => adminRoute, path: '/templates/$templateId', component: ŠablonDetailRoute });
const sessionsRoute = createRoute({ getParentRoute: () => adminRoute, path: '/sessions', component: SessionsRoute });
const sessionsNewRoute = createRoute({ getParentRoute: () => adminRoute, path: '/sessions/new', component: SessionNewRoute });
const sessionDetailRoute = createRoute({ getParentRoute: () => adminRoute, path: '/sessions/$sessionId', component: SessionDetailRoute });
const sessionMonitorRoute = createRoute({ getParentRoute: () => adminRoute, path: '/sessions/$sessionId/monitor', component: SessionMonitorRoute });
const gradingRoute = createRoute({ getParentRoute: () => adminRoute, path: '/grading', component: GradingRoute });
const attemptReviewRoute = createRoute({ getParentRoute: () => adminRoute, path: '/grading/$attemptId', component: AttemptReviewRoute });
const resultsRoute = createRoute({ getParentRoute: () => adminRoute, path: '/results', component: ResultsRoute });
const sessionResultsRoute = createRoute({ getParentRoute: () => adminRoute, path: '/results/$sessionId', component: SessionResultsRoute });
const auditRoute = createRoute({ getParentRoute: () => adminRoute, path: '/audit', component: AuditRoute });
const routeTree = rootRoute.addChildren([studentRoute, publicResultsRoute, loginRoute, adminRoute.addChildren([adminIndexRoute, subjectsRoute, subjectDetailRoute, studentsRoute, studentDetailRoute, questionsRoute, questionImportRoute, questionNewRoute, questionDetailRoute, templatesRoute, templatesNewRoute, templateDetailRoute, sessionsRoute, sessionsNewRoute, sessionDetailRoute, sessionMonitorRoute, gradingRoute, attemptReviewRoute, resultsRoute, sessionResultsRoute, auditRoute])]);
export const router = createRouter({ routeTree, defaultPreload: 'intent' });
export function AppRouter() { return <RouterProvider router={router} />; }
