import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router';

import { api } from '../../api/client.js';
import { PlatformAuthorProvider } from '../../auth/AuthContext.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { GLOBAL_CURRICULUM_NAVIGATION } from '../../config/platform-navigation.js';
import { BoardsPage } from '../admin/BoardsPage.jsx';
import { ClassesPage } from '../admin/ClassesPage.jsx';
import { RecycleBinPage } from '../admin/RecycleBinPage.jsx';
import { SubjectDetailPage } from '../admin/SubjectDetailPage.jsx';
import { SubjectsPage } from '../admin/SubjectsPage.jsx';
import { MockExamCreatePage } from '../mock-exams/MockExamCreatePage.jsx';
import { MockExamDetailPage } from '../mock-exams/MockExamDetailPage.jsx';
import { MockExamsPage } from '../mock-exams/MockExamsPage.jsx';
import { QuestionBankPage } from '../QuestionBankPage.jsx';
import { TopicsPage } from '../TopicsPage.jsx';
import { IndividualsAdminPage } from './IndividualsAdminPage.jsx';

const QuestionEditorPage = lazy(() =>
  import('../QuestionEditorPage.jsx').then((module) => ({ default: module.QuestionEditorPage })),
);
const IndividualMockDetail = lazy(() =>
  import('../admin/AnalyticsPage.jsx').then((module) => ({ default: module.IndividualMockDetail })),
);

function IndividualMockRoute() {
  const { id, mockExamId } = useParams();
  return <IndividualMockDetail key={id + ':' + mockExamId} id={id} mockExamId={mockExamId} />;
}

function QuestionEditorRoute() {
  const { id } = useParams();
  return (
    <Suspense fallback={<FullPageState loading title="Loading Question Editor" />}>
      <QuestionEditorPage key={id ?? 'new'} />
    </Suspense>
  );
}

export function PlatformLearningRoutes({ mockGeneration }) {
  const user = useQuery({
    queryKey: ['platform-author'],
    queryFn: async () => (await api.get('/workspace-user')).data,
  });
  if (user.isPending) return <FullPageState loading title="Loading Platform Workspace" />;
  if (user.error)
    return (
      <ErrorNotice
        error={user.error}
        title="Could Not Open Platform Workspace"
        onRetry={user.refetch}
      />
    );

  return (
    <PlatformAuthorProvider user={user.data}>
      <Routes>
        <Route
          path="/curriculum"
          element={<Navigate to={GLOBAL_CURRICULUM_NAVIGATION[0].to} replace />}
        />
        <Route path="/individuals/:id?" element={<IndividualsAdminPage />} />
        <Route path="/individuals/:id/mocks/:mockExamId" element={<IndividualMockRoute />} />
        <Route path="/question-bank" element={<QuestionBankPage />} />
        <Route path="/question-bank/new" element={<QuestionEditorRoute />} />
        <Route path="/question-bank/:id" element={<QuestionEditorRoute />} />
        <Route path="/mock-exams" element={<MockExamsPage />} />
        <Route
          path="/mock-exams/new"
          element={<MockExamCreatePage generation={mockGeneration} />}
        />
        <Route path="/mock-exams/:id" element={<MockExamDetailPage />} />
        <Route path="/admin/subjects" element={<SubjectsPage />} />
        <Route path="/admin/subjects/:id" element={<SubjectDetailPage />} />
        <Route path="/admin/classes" element={<ClassesPage />} />
        <Route path="/admin/boards" element={<BoardsPage />} />
        <Route path="/admin/courses" element={<Navigate to="/admin/classes" replace />} />
        <Route path="/admin/recycle-bin" element={<RecycleBinPage />} />
        <Route path="/topics" element={<TopicsPage />} />
        <Route path="*" element={<FullPageState title="Page Not Found" />} />
      </Routes>
    </PlatformAuthorProvider>
  );
}
