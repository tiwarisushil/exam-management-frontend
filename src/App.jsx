import { SaasLanding } from './pages/SaasLanding.jsx';
import { AcademicProfilePage, IndividualSignupPage } from './pages/individual/IndividualPages.jsx';
import { PracticeBuilderPage } from './pages/individual/PracticeBuilderPage.jsx';
import { PlatformPage } from './pages/PlatformPage.jsx';
import { OrganisationSettings } from './pages/OrganisationSettings.jsx';
import { slug, isIndividual, isIndividualLogin, isPlatform } from './config/organisation.js';
import { INDIVIDUAL_LOGIN_PATH } from './config/individual-navigation.js';
import { api } from './api/client.js';
import { useQuery, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, lazy, Suspense } from 'react';
import { Navigate, Outlet, RouterProvider, createBrowserRouter } from 'react-router';

import { ApiError } from './api/client.js';
import { AuthProvider, PERMISSIONS } from './auth/AuthContext.jsx';
import { RequireAuth } from './auth/RequireAuth.jsx';
import { RequirePermission } from './auth/RequirePermission.jsx';
import { RequireStaff, RequireStudent } from './auth/RoleGate.jsx';
import { FullPageState } from './components/FullPageState.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { BreadcrumbTitleProvider } from './layout/Breadcrumbs.jsx';
import { AppShell } from './layout/AppShell.jsx';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage.jsx';
import { BatchesPage } from './pages/admin/BatchesPage.jsx';
import { BoardsPage } from './pages/admin/BoardsPage.jsx';
import { ClassesPage } from './pages/admin/ClassesPage.jsx';
import { QuestionTypesPage } from './pages/admin/QuestionTypesPage.jsx';
import { RecycleBinPage } from './pages/admin/RecycleBinPage.jsx';
import { SubjectDetailPage } from './pages/admin/SubjectDetailPage.jsx';
import { SubjectsPage } from './pages/admin/SubjectsPage.jsx';
import { ModeratorDetailPage, StudentDetailPage } from './pages/admin/StaffAccountDetailPage.jsx';
import { ModeratorsPage } from './pages/admin/ModeratorsPage.jsx';
import { StudentsPage } from './pages/admin/StudentsPage.jsx';
import { TeacherDetailPage } from './pages/admin/TeacherDetailPage.jsx';
import { TeachersPage } from './pages/admin/TeachersPage.jsx';
import { HomeDashboard } from './pages/HomeDashboard.jsx';
import { ExamCreatePage } from './pages/exams/ExamCreatePage.jsx';
import { ExamDetailPage } from './pages/exams/ExamDetailPage.jsx';
import { ExamsPage } from './pages/exams/ExamsPage.jsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { IndividualLoginRedirect, LoginPage } from './pages/LoginPage.jsx';
import { MockExamCreatePage } from './pages/mock-exams/MockExamCreatePage.jsx';
import { MockExamDetailPage } from './pages/mock-exams/MockExamDetailPage.jsx';
import { MockExamsPage } from './pages/mock-exams/MockExamsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { QuestionBankPage } from './pages/QuestionBankPage.jsx';
import { ResetPasswordPage } from './pages/ResetPasswordPage.jsx';
import { TopicsPage } from './pages/TopicsPage.jsx';

const QuestionEditorPage = lazy(() =>
  import('./pages/QuestionEditorPage.jsx').then((module) => ({ default: module.QuestionEditorPage })),
);

function QuestionEditorRoute() {
  return (
    <Suspense fallback={<FullPageState loading title="Loading question editor" />}>
      <QuestionEditorPage />
    </Suspense>
  );
}

const StudentShell = lazy(() =>
  import('./layout/StudentShell.jsx').then((module) => ({ default: module.StudentShell })),
);
const StudentHomePage = lazy(() =>
  import('./pages/exam/StudentHomePage.jsx').then((module) => ({
    default: module.StudentHomePage,
  })),
);
const ExamLobbyPage = lazy(() =>
  import('./pages/exam/ExamLobbyPage.jsx').then((module) => ({ default: module.ExamLobbyPage })),
);
const ExamGatePage = lazy(() =>
  import('./pages/exam/ExamGatePage.jsx').then((module) => ({ default: module.ExamGatePage })),
);
const PracticePaperPage = lazy(() =>
  import('./pages/individual/PracticePaperPage.jsx').then((module) => ({ default: module.PracticePaperPage })),
);
const MockExamGatePage = lazy(() =>
  import('./pages/exam/ExamGatePage.jsx').then((module) => ({ default: module.MockExamGatePage })),
);
const ExamCatalogPage = lazy(() =>
  import('./pages/exam/ExamCatalogPage.jsx').then((module) => ({
    default: module.ExamCatalogPage,
  })),
);
const StudentResultsPage = lazy(() =>
  import('./pages/exam/StudentResultsPage.jsx').then((module) => ({
    default: module.StudentResultsPage,
  })),
);
const ExamAttemptPage = lazy(() =>
  import('./pages/exam/ExamAttemptPage.jsx').then((module) => ({
    default: module.ExamAttemptPage,
  })),
);
const ExamDonePage = lazy(() =>
  import('./pages/exam/ExamDonePage.jsx').then((module) => ({ default: module.ExamDonePage })),
);
const StudentProfilePage = lazy(() =>
  import('./pages/exam/StudentProfilePage.jsx').then((module) => ({
    default: module.StudentProfilePage,
  })),
);
const StudentNotificationsPage = lazy(() =>
  import('./pages/exam/StudentNotificationsPage.jsx').then((module) => ({
    default: module.StudentNotificationsPage,
  })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
        failureCount < 2,
    },
  },
});

function Root() {
  const branding = useQuery({
    queryKey: ['branding'],
    queryFn: async () => (await api.get('/branding', { auth: false })).data,
  });
  const brand = branding.data;
  useEffect(() => {
    if (!brand) return;
    document.title = brand.name;
    const style = document.documentElement.style;
    style.setProperty('--color-primary', brand.themeColor);
    style.setProperty(
      '--color-primary-hover',
      'color-mix(in srgb, ' + brand.themeColor + ' 80%, black)',
    );
    style.setProperty(
      '--color-accent-text',
      'color-mix(in srgb, ' + brand.themeColor + ' 65%, black)',
    );
    style.setProperty('--color-hero', 'color-mix(in srgb, ' + brand.themeColor + ' 35%, #101421)');
    style.setProperty(
      '--color-primary-soft',
      'color-mix(in srgb, ' + brand.themeColor + ' 10%, white)',
    );
    const rgb = brand.themeColor
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    style.setProperty(
      '--color-on-primary',
      0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 0.179 ? '#111' : '#fff',
    );
  }, [brand]);
  if (branding.isPending) return <FullPageState loading title="Loading organisation" />;
  if (!brand)
    return (
      <FullPageState
        title={
          branding.error?.code === 'ORGANISATION_DISABLED'
            ? branding.error.message
            : branding.error?.status === 404
              ? 'Organisation not found'
              : 'Could not load organisation'
        }
      />
    );

  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

const guarded = (permission, children) => ({
  element: <RequirePermission permission={permission} />,
  children,
});

function StudentSuspense({ children }) {
  return (
    <Suspense fallback={<FullPageState loading title="Loading exam hall" />}>{children}</Suspense>
  );
}

const tenantRoutes = [
  ...(isIndividual ? [{ path: INDIVIDUAL_LOGIN_PATH, element: <IndividualLoginRedirect /> }] : []),
  {
    element: <Root />,
    children: [
      { path: '/', element: isIndividual ? <Navigate to='/exam' replace /> : <LandingPage /> },
      ...(!isIndividual ? [{ path: '/login', element: <LoginPage /> }] : []),
      { path: '/register', element: isIndividual ? <IndividualSignupPage /> : <Navigate to='/login' replace /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <RequireStudent />,
            children: [
              {
                element: (
                  <StudentSuspense>
                    <StudentShell />
                  </StudentSuspense>
                ),
                children: [
                  { path: '/exam', element: <StudentHomePage /> },
                  { path: '/exam/exams', element: <ExamLobbyPage /> },
                  { path: '/exam/catalog', element: <ExamCatalogPage /> },
                  ...(isIndividual ? [
                    { path: '/exam/practice/new', element: <PracticeBuilderPage /> },
                    { path: '/exam/practice/:id/paper', element: <PracticePaperPage /> },
                    { path: '/exam/academic-profile', element: <AcademicProfilePage /> },
                  ] : []),
                  { path: '/exam/results', element: <StudentResultsPage /> },
                  { path: '/exam/notifications', element: <StudentNotificationsPage /> },
                  { path: '/exam/profile', element: <StudentProfilePage /> },
                  { path: '/exam/attempts/:attemptId/done', element: <ExamDonePage /> },
                  { path: '/exam/attempts/:attemptId', element: <ExamAttemptPage /> },
                  { path: '/exam/mock/:mockExamId', element: <MockExamGatePage /> },
                  { path: '/exam/:examId', element: <ExamGatePage /> },
                ],
              },
            ],
          },
          {
            element: <RequireStaff />,
            children: [
              {
                element: <AppShell />,
                children: [
                  { path: '/dashboard', element: <HomeDashboard /> },
                  { path: '/question-bank', element: <QuestionBankPage /> },
                  guarded(PERMISSIONS.QUESTION_WRITE, [
                    { path: '/question-bank/new', element: <QuestionEditorRoute /> },
                  ]),
                  { path: '/question-bank/:id', element: <QuestionEditorRoute /> },
                  guarded(PERMISSIONS.TOPIC_READ, [{ path: '/topics', element: <TopicsPage /> }]),
                  { path: '/profile', element: <ProfilePage /> },

                  guarded(PERMISSIONS.EXAM_MANAGE, [
                    { path: '/exams', element: <ExamsPage /> },
                    { path: '/exams/new', element: <ExamCreatePage /> },
                    { path: '/exams/:id', element: <ExamDetailPage /> },
                  ]),

                  guarded(PERMISSIONS.MOCK_EXAM_MANAGE, [
                    { path: '/mock-exams', element: <MockExamsPage /> },
                    { path: '/mock-exams/new', element: <MockExamCreatePage /> },
                    { path: '/mock-exams/:id', element: <MockExamDetailPage /> },
                  ]),

                  guarded(PERMISSIONS.REPORT_VIEW, [
                    { path: '/admin', element: <AdminOverviewPage /> },
                  ]),
                  guarded(PERMISSIONS.USER_MANAGE, [
                    { path: '/admin/organisation', element: <OrganisationSettings /> },
                    { path: '/admin/teachers', element: <TeachersPage /> },
                    { path: '/admin/teachers/:id', element: <TeacherDetailPage /> },
                    { path: '/admin/students', element: <StudentsPage /> },
                    { path: '/admin/batches', element: <BatchesPage /> },
                    { path: '/admin/students/:id', element: <StudentDetailPage /> },
                    { path: '/admin/moderators', element: <ModeratorsPage /> },
                    { path: '/admin/moderators/:id', element: <ModeratorDetailPage /> },
                  ]),
                  guarded(PERMISSIONS.SUBJECT_MANAGE, [
                    { path: '/admin/subjects', element: <SubjectsPage /> },
                    { path: '/admin/subjects/:id', element: <SubjectDetailPage /> },
                  ]),
                  guarded(PERMISSIONS.BOARD_MANAGE, [
                    { path: '/admin/boards', element: <BoardsPage /> },
                  ]),
                  guarded(PERMISSIONS.CLASS_MANAGE, [
                    { path: '/admin/classes', element: <ClassesPage /> },
                  ]),
                  guarded(PERMISSIONS.RECYCLE_BIN_MANAGE, [
                    { path: '/admin/recycle-bin', element: <RecycleBinPage /> },
                  ]),
                  guarded(PERMISSIONS.SETTINGS_MANAGE, [
                    { path: '/admin/question-types', element: <QuestionTypesPage /> },
                  ]),
                ],
              },
            ],
          },
        ],
      },
      // Outside RequireAuth so `/` is never stolen by an auth layout index/splat.
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
const router = createBrowserRouter(
  isPlatform
    ? [{ path: '*', element: <PlatformPage /> }]
    : isIndividualLogin
      ? [{ element: <Root />, children: [{ path: INDIVIDUAL_LOGIN_PATH, element: <LoginPage /> }] }]
      : slug
        ? tenantRoutes
        : [{ path: '/', element: <SaasLanding /> }],
  { basename: slug && !isIndividualLogin ? '/' + slug : '/' },
);
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BreadcrumbTitleProvider>
          <RouterProvider router={router} />
        </BreadcrumbTitleProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
