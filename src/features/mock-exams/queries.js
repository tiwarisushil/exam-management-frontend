import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { mockExamApi, profileApi } from '../../api/endpoints.js';
import { useAuth } from '../../auth/useAuth.js';
import { useClassCatalog, useSubjectCatalog } from '../admin/queries.js';
import { binKeys } from '../recycle-bin/queries.js';

export const mockExamKeys = {
  all: ['mock-exams'],
  list: (params) => ['mock-exams', 'list', params],
  detail: (id) => ['mock-exams', 'detail', id],
  landing: ['mock-exams', 'landing'],
};

export function useMockCatalog() {
  const { user } = useAuth();
  const teacher = user.role === 'teacher';
  const subjects = useSubjectCatalog({ assignedOnly: teacher });
  const classes = useClassCatalog({ assignedOnly: teacher });
  const batches = useQuery({
    queryKey: ['profile', 'batches', user.id],
    queryFn: async () => (await profileApi.batches()).data,
    enabled: teacher,
  });
  return { teacher, subjects, classes, batches };
}

export function useMockExams(params) {
  return useQuery({
    queryKey: mockExamKeys.list(params),
    queryFn: async () => mockExamApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useLandingMockExams() {
  return useQuery({
    queryKey: mockExamKeys.landing,
    queryFn: async () => (await mockExamApi.landing()).data,
    staleTime: 60_000,
  });
}

export function useMockExam(id) {
  return useQuery({
    queryKey: mockExamKeys.detail(id),
    queryFn: async () => (await mockExamApi.get(id)).data,
    enabled: Boolean(id),
  });
}

export function useMockResults(id, params, studentId) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...mockExamKeys.detail(id), 'results', user.id, studentId, params],
    queryFn: async () => {
      const response = studentId
        ? await mockExamApi.studentResults(id, studentId, params)
        : await mockExamApi.results(id, params);
      return response.data;
    },
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
  });
}

function useMockExamMutation(id, mutationFn, { detailFromResult = true } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      if (detailFromResult && data?.id) {
        queryClient.setQueryData(mockExamKeys.detail(data.id), data);
      }
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['mock-exams', 'list'] }),
        queryClient.invalidateQueries({ queryKey: mockExamKeys.landing }),
        !detailFromResult &&
          id &&
          queryClient.invalidateQueries({ queryKey: mockExamKeys.detail(id) }),
      ]);
    },
  });
}

export function useCreateMockExam() {
  return useMockExamMutation(null, async (payload) => (await mockExamApi.create(payload)).data);
}

export function useUpdateMockExam(id) {
  return useMockExamMutation(id, async (payload) => (await mockExamApi.update(id, payload)).data);
}

export function useSetMockExamPaper(id) {
  return useMockExamMutation(id, async (paper) => (await mockExamApi.setPaper(id, paper)).data);
}

export function usePublishMockExam(id) {
  return useMockExamMutation(
    id,
    async (publication) => (await mockExamApi.publish(id, publication)).data,
  );
}

export function useReplaceMockExamThumbnail(id) {
  return useMockExamMutation(
    id,
    async (thumbnail) => (await mockExamApi.replaceThumbnail(id, thumbnail)).data,
    { detailFromResult: false },
  );
}

export function useUnpublishMockExam(id) {
  return useMockExamMutation(id, async () => (await mockExamApi.unpublish(id)).data);
}

export function useSetMockExamLanding(id) {
  return useMockExamMutation(
    id,
    async (payload) => (await mockExamApi.setLanding(id, payload)).data,
  );
}

export function useDeleteMockExam(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => mockExamApi.remove(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: mockExamKeys.detail(id) });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['mock-exams', 'list'] }),
        queryClient.invalidateQueries({ queryKey: mockExamKeys.landing }),
        queryClient.invalidateQueries({ queryKey: binKeys.all }),
      ]);
    },
  });
}
