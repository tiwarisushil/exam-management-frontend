import { SignInLanding } from './pages/SignInLanding.jsx';
import { DEFAULT_THEME_COLOR, SMARTTEST, workspaceColor } from './config/brand.js';
import { IndividualSignupPage } from './pages/individual/IndividualPages.jsx';
import { PracticeBuilderPage } from './pages/individual/PracticeBuilderPage.jsx';
import { slug, isIndividual, isIndividualLogin, isPlatform } from './config/organisation.js';
import { INDIVIDUAL_LOGIN_PATH } from './config/individual-navigation.js';
import { api } from './api/client.js';
import { useQuery, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, lazy, Suspense } from 'react';
import {
  Navigate,
  Outlet,
  RouterProvider,
  createBrowserRouter,
  useLocation,
  useParams,
} from 'react-router';

import { ApiError } from './api/client.js';
import { AuthProvider } from './auth/AuthContext.jsx';
import { PERMISSIONS, useAuth } from './auth/useAuth.js';
import { RequireAuth } from './auth/RequireAuth.jsx';
import { RequirePermission } from './auth/RequirePermission.jsx';
import { RequireRole, RequireStaff, RequireStudent } from './auth/RoleGate.jsx';
import { FullPageState } from './components/FullPageState.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { BreadcrumbTitleProvider } from './layout/Breadcrumbs.jsx';
import { AppShell } from './layout/AppShell.jsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { IndividualLoginRedirect, LoginPage } from './pages/LoginPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { ResetPasswordPage } from './pages/ResetPasswordPage.jsx';

// Let the router fetch the matched screen while keeping the shared shell mounted.
function loadPage(importPage, name) {
  return async () => ({ Component: (await importPage())[name] });
}

const QuestionEditorPage = lazy(() =>
  import('./pages/QuestionEditorPage.jsx').then((module) => ({
    default: module.QuestionEditorPage,
  })),
);

const MyAnalyticsPage = lazy(() =>
  import('./pages/insights/StudentAnalyticsPage.jsx').then((module) => ({
    default: module.MyAnalyticsPage,
  })),
);

/** The old staff detail views now live under /analytics. */
function LegacyStudentAnalytics() {
  const { id } = useParams();
  return <Navigate replace to={'/analytics/students/' + id} />;
}

function LegacyPaperAnalytics() {
  const { id } = useParams();
  const { search } = useLocation();
  const kind = new URLSearchParams(search).get('source') === 'mock_exam' ? 'mock' : 'exam';
  return <Navigate replace to={'/analytics/' + kind + '/' + id} />;
}

function QuestionEditorRoute() {
  return (
    <Suspense fallback={<FullPageState loading title="Loading Question Editor" />}>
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
const LearnerStore = lazy(() => import('./pages/individual/LearnerStore.jsx'));
const BundleList = lazy(() =>
  import('./pages/individual/BundlePages.jsx').then((m) => ({ default: m.BundleList })),
);
const BundleDetail = lazy(() =>
  import('./pages/individual/BundlePages.jsx').then((m) => ({ default: m.BundleDetail })),
);
const ExamGatePage = lazy(() =>
  import('./pages/exam/ExamGatePage.jsx').then((module) => ({ default: module.ExamGatePage })),
);
const PracticePaperPage = lazy(() =>
  import('./pages/individual/PracticePaperPage.jsx').then((module) => ({
    default: module.PracticePaperPage,
  })),
);
const IndividualAIMockPage = lazy(() =>
  import('./pages/individual/IndividualAIMockPage.jsx').then((module) => ({
    default: module.IndividualAIMockPage,
  })),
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
const DirectExamGatePage = lazy(() =>
  import('./pages/exam/DirectExamGatePage.jsx').then((module) => ({
    default: module.DirectExamGatePage,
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

function LegacyOrganisationAnalytics() {
  const { view, id } = useParams();
  const { search, hash } = useLocation();
  const pathname =
    view && view !== 'overview'
      ? '/admin/overview/' + encodeURIComponent(view) + (id ? '/' + encodeURIComponent(id) : '')
      : '/admin';
  return <Navigate replace to={{ pathname, search, hash }} />;
}

function LegacyOverviewList({ destination }) {
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  const pathname =
    destination === '/exams' && params.get('source') === 'mock_exam' ? '/mock-exams' : destination;
  if (destination === '/exams') params.delete('source');
  return <Navigate replace to={{ pathname, search: params.toString(), hash }} />;
}

function Root() {
  const branding = useQuery({
    queryKey: ['branding'],
    queryFn: async () => (await api.get('/branding', { auth: false })).data,
  });
  const brand = branding.data;
  useEffect(() => {
    if (!brand) return;
    document.title = isIndividual ? SMARTTEST.name : brand.name;
    const color = workspaceColor(brand.themeColor);
    if (color.toLowerCase() === DEFAULT_THEME_COLOR) return;
    const style = document.documentElement.style;
    style.setProperty('--color-primary', color);
    style.setProperty('--color-primary-hover', 'color-mix(in srgb, ' + color + ' 90%, gray)');
    style.setProperty('--color-accent-text', 'color-mix(in srgb, ' + color + ' 52%, black)');
    style.setProperty('--color-primary-ink', 'var(--color-accent-text)');
    style.setProperty('--color-primary-lip', 'color-mix(in srgb, ' + color + ' 65%, black)');
    style.setProperty(
      '--color-primary-soft-border',
      'color-mix(in srgb, ' + color + ' 35%, white)',
    );
    style.setProperty('--color-primary-soft', 'color-mix(in srgb, ' + color + ' 10%, white)');
    const rgb = color
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    style.setProperty(
      '--color-on-primary',
      0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 0.179 ? '#111' : '#fff',
    );
    return () => {
      for (const token of [
        'primary',
        'primary-hover',
        'accent-text',
        'primary-ink',
        'primary-lip',
        'primary-soft-border',
        'primary-soft',
        'on-primary',
      ]) {
        style.removeProperty('--color-' + token);
      }
    };
  }, [brand]);
  if (branding.isPending) return <FullPageState loading title="Loading Organisation" />;
  if (!brand)
    return (
      <FullPageState
        title={
          branding.error?.code === 'ORGANISATION_DISABLED'
            ? branding.error.message
            : branding.error?.status === 404
              ? 'Organisation Not Found'
              : 'Could Not Load Organisation'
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
    <Suspense fallback={<FullPageState loading title="Loading Exam Hall" />}>{children}</Suspense>
  );
}

// Only the public storefront may render without a learner session.
function BrowseAccess() {
  return useAuth().status === 'anonymous' ? <Outlet /> : <RequireAuth />;
}
function BrowseLearner() {
  return useAuth().status === 'anonymous' ? <Outlet /> : <RequireStudent />;
}
function IndividualCatalogRedirect() {
  const { search, hash } = useLocation();
  return <Navigate replace to={'/exam/bundles' + search + hash} />;
}
function IndividualMock() {
  return useAuth().status === 'anonymous' ? (
    <LearnerStore />
  ) : (
    <MockExamGatePage preview={<LearnerStore />} />
  );
}

const tenantRoutes = [
  ...(isIndividual ? [{ path: INDIVIDUAL_LOGIN_PATH, element: <IndividualLoginRedirect /> }] : []),
  {
    element: <Root />,
    hydrateFallbackElement: <FullPageState loading title="Loading Workspace" />,
    children: [
      { path: '/', element: isIndividual ? <Navigate to="/exam" replace /> : <LandingPage /> },
      ...(!isIndividual ? [{ path: '/login', element: <LoginPage /> }] : []),
      ...(!isIndividual
        ? [
            {
              path: '/direct-exam/:linkToken',
              element: (
                <StudentSuspense>
                  <DirectExamGatePage />
                </StudentSuspense>
              ),
            },
          ]
        : []),
      ...(!isIndividual
        ? [
            {
              path: '/direct-attempts/:attemptId/done',
              element: (
                <StudentSuspense>
                  <ExamDonePage />
                </StudentSuspense>
              ),
            },
            {
              path: '/direct-attempts/:attemptId',
              element: (
                <StudentSuspense>
                  <div className="student-exam-shell">
                    <ExamAttemptPage />
                  </div>
                </StudentSuspense>
              ),
            },
          ]
        : []),
      {
        path: '/register',
        element: isIndividual ? <IndividualSignupPage /> : <Navigate to="/login" replace />,
      },
      {
        path: '/forgot-password',
        element: isIndividual ? <IndividualLoginRedirect recovery /> : <ForgotPasswordPage />,
      },
      {
        path: '/reset-password',
        element: isIndividual ? <IndividualLoginRedirect recovery /> : <ResetPasswordPage />,
      },
      ...(isIndividual
        ? [
            {
              element: <BrowseAccess />,
              children: [
                {
                  element: <BrowseLearner />,
                  children: [
                    {
                      element: (
                        <StudentSuspense>
                          <StudentShell />
                        </StudentSuspense>
                      ),
                      children: [
                        { path: '/exam', element: <LearnerStore home /> },
                        { path: '/exam/catalog', element: <IndividualCatalogRedirect /> },
                        { path: '/exam/bundles', element: <BundleList /> },
                        { path: '/exam/bundles/:id', element: <BundleDetail /> },
                        { path: '/exam/mock/:mockExamId', element: <IndividualMock /> },
                      ],
                    },
                  ],
                },
              ],
            },
          ]
        : []),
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
                  ...(!isIndividual
                    ? [
                        { path: '/exam', element: <StudentHomePage /> },
                        { path: '/exam/catalog', element: <ExamCatalogPage /> },
                        { path: '/exam/mock/:mockExamId', element: <MockExamGatePage /> },
                      ]
                    : []),
                  { path: '/exam/exams', element: <ExamLobbyPage /> },
                  ...(isIndividual
                    ? [
                        { path: '/exam/my-bundles', element: <BundleList owned /> },
                        { path: '/exam/practice/new', element: <PracticeBuilderPage /> },
                        { path: '/exam/ai-mock', element: <IndividualAIMockPage /> },
                        { path: '/exam/practice/:id/paper', element: <PracticePaperPage /> },
                        { path: '/exam/academic-profile', element: <Navigate replace to="/exam/profile" /> },
                      ]
                    : []),
                  { path: '/exam/analytics', element: <MyAnalyticsPage /> },
                  { path: '/exam/results', element: <StudentResultsPage /> },
                  { path: '/exam/notifications', element: <StudentNotificationsPage /> },
                  { path: '/exam/profile', element: <StudentProfilePage /> },
                  { path: '/exam/attempts/:attemptId/done', element: <ExamDonePage /> },
                  { path: '/exam/attempts/:attemptId', element: <ExamAttemptPage /> },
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
                  {
                    path: '/dashboard',
                    lazy: loadPage(() => import('./pages/HomeDashboard.jsx'), 'HomeDashboard'),
                  },
                  {
                    path: '/question-bank',
                    lazy: loadPage(
                      () => import('./pages/QuestionBankPage.jsx'),
                      'QuestionBankPage',
                    ),
                  },
                  guarded(PERMISSIONS.QUESTION_WRITE, [
                    { path: '/question-bank/new', element: <QuestionEditorRoute /> },
                  ]),
                  { path: '/question-bank/:id', element: <QuestionEditorRoute /> },
                  guarded(PERMISSIONS.TOPIC_READ, [
                    {
                      path: '/topics',
                      lazy: loadPage(() => import('./pages/TopicsPage.jsx'), 'TopicsPage'),
                    },
                    {
                      path: '/topics/:topicId/subtopics',
                      lazy: loadPage(() => import('./pages/TopicsPage.jsx'), 'TopicsPage'),
                    },
                  ]),
                  { path: '/profile', element: <ProfilePage /> },

                  guarded(PERMISSIONS.EXAM_MANAGE, [
                    {
                      path: '/exams',
                      lazy: loadPage(() => import('./pages/exams/ExamsPage.jsx'), 'ExamsPage'),
                    },
                    {
                      path: '/exams/new',
                      lazy: loadPage(
                        () => import('./pages/exams/ExamCreatePage.jsx'),
                        'ExamCreatePage',
                      ),
                    },
                    {
                      path: '/exams/:id',
                      lazy: loadPage(
                        () => import('./pages/exams/ExamDetailPage.jsx'),
                        'ExamDetailPage',
                      ),
                    },
                  ]),

                  guarded(PERMISSIONS.MOCK_EXAM_MANAGE, [
                    {
                      path: '/mock-exams',
                      lazy: loadPage(
                        () => import('./pages/mock-exams/MockExamsPage.jsx'),
                        'MockExamsPage',
                      ),
                    },
                    {
                      path: '/mock-exams/new',
                      lazy: loadPage(
                        () => import('./pages/mock-exams/MockExamCreatePage.jsx'),
                        'MockExamCreatePage',
                      ),
                    },
                    {
                      path: '/mock-exams/:id',
                      lazy: loadPage(
                        () => import('./pages/mock-exams/MockExamDetailPage.jsx'),
                        'MockExamDetailPage',
                      ),
                    },
                  ]),

                  {
                    element: <RequireRole roles={['admin', 'teacher']} />,
                    children: [
                      {
                        path: '/analytics',
                        lazy: loadPage(
                          () => import('./pages/insights/AnalyticsHome.jsx'),
                          'AnalyticsHome',
                        ),
                      },
                      {
                        path: '/analytics/students/:id',
                        lazy: loadPage(
                          () => import('./pages/insights/StudentAnalyticsPage.jsx'),
                          'StudentAnalyticsPage',
                        ),
                      },
                      {
                        path: '/analytics/batch/:id',
                        lazy: loadPage(
                          () => import('./pages/insights/GroupAnalyticsPage.jsx'),
                          'BatchAnalyticsPage',
                        ),
                      },
                      {
                        path: '/analytics/class/:id',
                        lazy: loadPage(
                          () => import('./pages/insights/GroupAnalyticsPage.jsx'),
                          'ClassAnalyticsPage',
                        ),
                      },
                      {
                        path: '/analytics/exam/:id',
                        lazy: loadPage(
                          () => import('./pages/insights/PaperAnalyticsPage.jsx'),
                          'ExamAnalyticsPage',
                        ),
                      },
                      {
                        path: '/analytics/mock/:id',
                        lazy: loadPage(
                          () => import('./pages/insights/PaperAnalyticsPage.jsx'),
                          'MockAnalyticsPage',
                        ),
                      },
                    ],
                  },
                  guarded(PERMISSIONS.REPORT_VIEW, [
                    { path: '/admin/overview/students/:id', element: <LegacyStudentAnalytics /> },
                    { path: '/admin/overview/exams/:id', element: <LegacyPaperAnalytics /> },
                    {
                      path: '/admin',
                      lazy: loadPage(
                        () => import('./pages/admin/AnalyticsPage.jsx'),
                        'AnalyticsPage',
                      ),
                    },
                    {
                      path: '/admin/overview/reports',
                      element: <Navigate replace to="/admin" />,
                    },
                    ...[
                      'students',
                      'teachers',
                      'classes',
                      'batches',
                      'subjects',
                      'boards',
                      'exams',
                    ].map((section) => ({
                      path: '/admin/overview/' + section,
                      element: (
                        <LegacyOverviewList
                          destination={section === 'exams' ? '/exams' : '/admin/' + section}
                        />
                      ),
                    })),
                    {
                      path: '/admin/overview/:view/:id?',
                      lazy: loadPage(
                        () => import('./pages/admin/AnalyticsPage.jsx'),
                        'AnalyticsPage',
                      ),
                    },
                    {
                      path: '/admin/analytics/:view?/:id?',
                      element: <LegacyOrganisationAnalytics />,
                    },
                  ]),
                  guarded(PERMISSIONS.USER_MANAGE, [
                    {
                      path: '/admin/organisation',
                      lazy: loadPage(
                        () => import('./pages/OrganisationSettings.jsx'),
                        'OrganisationSettings',
                      ),
                    },
                    {
                      path: '/admin/teachers',
                      lazy: loadPage(
                        () => import('./pages/admin/TeachersPage.jsx'),
                        'TeachersPage',
                      ),
                    },
                    {
                      path: '/admin/teachers/:id',
                      lazy: loadPage(
                        () => import('./pages/admin/TeacherDetailPage.jsx'),
                        'TeacherDetailPage',
                      ),
                    },
                    {
                      path: '/admin/students',
                      lazy: loadPage(
                        () => import('./pages/admin/StudentsPage.jsx'),
                        'StudentsPage',
                      ),
                    },
                    {
                      path: '/admin/batches',
                      lazy: loadPage(() => import('./pages/admin/BatchesPage.jsx'), 'BatchesPage'),
                    },
                    {
                      path: '/admin/students/:id',
                      lazy: loadPage(
                        () => import('./pages/admin/StaffAccountDetailPage.jsx'),
                        'StudentDetailPage',
                      ),
                    },
                    {
                      path: '/admin/moderators',
                      lazy: loadPage(
                        () => import('./pages/admin/ModeratorsPage.jsx'),
                        'ModeratorsPage',
                      ),
                    },
                    {
                      path: '/admin/moderators/:id',
                      lazy: loadPage(
                        () => import('./pages/admin/StaffAccountDetailPage.jsx'),
                        'ModeratorDetailPage',
                      ),
                    },
                  ]),
                  guarded(PERMISSIONS.SUBJECT_MANAGE, [
                    {
                      path: '/admin/subjects',
                      lazy: loadPage(
                        () => import('./pages/admin/SubjectsPage.jsx'),
                        'SubjectsPage',
                      ),
                    },
                    {
                      path: '/admin/subjects/:id',
                      lazy: loadPage(
                        () => import('./pages/admin/SubjectDetailPage.jsx'),
                        'SubjectDetailPage',
                      ),
                    },
                    {
                      path: '/admin/subjects/:id/topics/:topicId',
                      lazy: loadPage(
                        () => import('./pages/admin/SubjectDetailPage.jsx'),
                        'TopicDetailPage',
                      ),
                    },
                  ]),
                  guarded(PERMISSIONS.BOARD_MANAGE, [
                    {
                      path: '/admin/boards',
                      lazy: loadPage(() => import('./pages/admin/BoardsPage.jsx'), 'BoardsPage'),
                    },
                  ]),
                  guarded(PERMISSIONS.CLASS_MANAGE, [
                    {
                      path: '/admin/classes',
                      lazy: loadPage(() => import('./pages/admin/ClassesPage.jsx'), 'ClassesPage'),
                    },
                  ]),
                  guarded(PERMISSIONS.RECYCLE_BIN_MANAGE, [
                    {
                      path: '/admin/recycle-bin',
                      lazy: loadPage(
                        () => import('./pages/admin/RecycleBinPage.jsx'),
                        'RecycleBinPage',
                      ),
                    },
                  ]),
                  guarded(PERMISSIONS.SETTINGS_MANAGE, [
                    {
                      path: '/admin/question-types',
                      lazy: loadPage(
                        () => import('./pages/admin/QuestionTypesPage.jsx'),
                        'QuestionTypesPage',
                      ),
                    },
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
    ? [
        {
          path: '*',
          hydrateFallbackElement: <FullPageState loading title="Loading Platform" />,
          lazy: loadPage(() => import('./pages/PlatformPage.jsx'), 'PlatformPage'),
        },
      ]
    : isIndividualLogin
      ? [{ element: <Root />, children: [{ path: INDIVIDUAL_LOGIN_PATH, element: <LoginPage /> }] }]
      : slug
        ? tenantRoutes
        : [{ path: '/', element: <SignInLanding /> }],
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
