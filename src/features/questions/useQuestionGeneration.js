import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { API_BASE_URL } from '../../api/client.js';
import { individualPracticeApi, mockExamApi, questionApi } from '../../api/endpoints.js';
import { questionKeys } from './queries.js';

const terminal = (status) => status === 'completed' || status === 'failed';
const definitiveRejection = (error) =>
  [400, 401, 403, 409, 422, 429].includes(error.status) ||
  ['QUESTION_GENERATION_DISABLED', 'MEDIA_NOT_CONFIGURED'].includes(error.code);

function readRequest(key) {
  try {
    const request = JSON.parse(window.localStorage.getItem(key));
    return typeof request?.payload?.requestId === 'string' ? request : null;
  } catch {
    return null;
  }
}

function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function useQuestionGeneration(
  authorId,
  canWrite,
  { mockExam = false, replacementFor, individualPractice = false } = {},
) {
  const key = `ems.question-generation:${API_BASE_URL}:${authorId}${
    replacementFor
      ? `:mock-question:${replacementFor}`
      : individualPractice
        ? ':individual-ai-mock'
        : mockExam
          ? ':mock-exam'
          : ''
  }`;
  const [saved, setSaved] = useState(() => ({ key, request: readRequest(key) }));
  const request = saved.key === key ? saved.request : readRequest(key);
  const jobId = request?.payload.requestId;
  const queryClient = useQueryClient();
  const availability = useQuery({
    queryKey: ['question-generation', 'availability', key],
    queryFn: async () =>
      (
        await (individualPractice
          ? individualPracticeApi.aiMockStatus()
          : questionApi.generationAvailability())
      ).data,
    enabled: canWrite,
    staleTime: 60_000,
    refetchInterval: ({ state }) => (state.data?.quota ? 30_000 : false),
  });
  const submit = useMutation({
    mutationFn: (payload) => {
      if (replacementFor) return mockExamApi.regenerateQuestion(replacementFor, payload);
      if (individualPractice) return individualPracticeApi.generateAiMock(payload);
      return mockExam ? mockExamApi.generate(payload) : questionApi.generate(payload);
    },
    retry: false,
  });
  const job = useQuery({
    queryKey: ['question-generation', 'job', key, jobId],
    queryFn: async () =>
      (
        await (individualPractice
          ? individualPracticeApi.aiMockJob(jobId)
          : questionApi.generationJob(jobId))
      ).data,
    enabled: canWrite && Boolean(jobId) && !submit.isPending,
    retry: false,
    refetchInterval: ({ state }) =>
      terminal(state.data?.status) || [403, 404].includes(state.error?.status) ? false : 2500,
  });

  useEffect(() => {
    if (canWrite && terminal(job.data?.status)) {
      void queryClient.invalidateQueries({
        queryKey: ['question-generation', 'availability', key],
      });
      void queryClient.invalidateQueries({ queryKey: ['organisation-generation-quota'] });
      void queryClient.invalidateQueries({ queryKey: ['organisation-ai-usage'] });
      if ((mockExam && !individualPractice) || replacementFor) {
        void queryClient.invalidateQueries({ queryKey: ['platform-directory'] });
      }
    }
    if (canWrite && job.data?.status === 'completed') {
      void queryClient.invalidateQueries({ queryKey: questionKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['topics'] });
      if ((mockExam && !individualPractice) || replacementFor)
        void queryClient.invalidateQueries({ queryKey: ['mock-exams'] });
      if (individualPractice) {
        void queryClient.invalidateQueries({ queryKey: ['practice-topics'] });
        void queryClient.invalidateQueries({ queryKey: ['attempts', 'mine'] });
        void queryClient.invalidateQueries({ queryKey: ['attempts', 'catalog'] });
      }
    }
  }, [canWrite, individualPractice, job.data, key, mockExam, queryClient, replacementFor]);

  const remember = useCallback(
    (next) => {
      setSaved({ key, request: next });
      try {
        if (next) {
          const stored = next.payload.material
            ? { payload: { requestId: next.payload.requestId }, accepted: true }
            : next;
          window.localStorage.setItem(key, JSON.stringify(stored));
        } else window.localStorage.removeItem(key);
      } catch {
        // Progress can still be tracked in this tab when storage is unavailable.
      }
    },
    [key],
  );
  const dismiss = useCallback(() => remember(null), [remember]);
  const markReviewed = useCallback(() => {
    if (request && !request.reviewed) remember({ ...request, reviewed: true });
  }, [remember, request]);

  async function start(values) {
    const payload = { ...values, requestId: newRequestId() };
    remember({ payload, accepted: false });
    try {
      await submit.mutateAsync(payload);
    } catch (error) {
      if (definitiveRejection(error)) {
        remember(null);
        if (error.code === 'AI_QUESTION_LIMIT_REACHED') {
          void availability.refetch();
          void queryClient.invalidateQueries({ queryKey: ['organisation-generation-quota'] });
        }
        throw error;
      }
      // The API may have queued the job before the connection failed.
      return;
    }
    remember({ payload, accepted: true });
    if (availability.data?.quota) void availability.refetch();
    void queryClient.invalidateQueries({
      queryKey: ['question-generation', 'job', key, payload.requestId],
    });
  }

  async function retry() {
    await submit.mutateAsync(request.payload);
    remember({ ...request, accepted: true });
    if (availability.data?.quota) void availability.refetch();
    await job.refetch();
  }

  return {
    availability: availability.data,
    availabilityError: availability.error,
    availabilityLoading: availability.isPending,
    refreshAvailability: availability.refetch,
    request,
    job,
    start,
    retry,
    busy: submit.isPending,
    blocked: Boolean(request && !terminal(job.data?.status) && job.error?.status !== 403),
    dismiss,
    markReviewed,
  };
}
