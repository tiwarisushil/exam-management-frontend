import { useQuery } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { api } from '../../api/client.js';
import { globalQuestionApi, questionApi } from '../../api/endpoints.js';
import { DetailDialog } from '../../components/DetailDialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { toPlainText } from '../../lib/rich-text.js';
import { cn, iconButtonSm } from '../../lib/ui.js';
import { AiGeneratedBadge } from './AiGeneratedBadge.jsx';
import { questionKeys } from './queries.js';
import { formFromQuestion } from './question-model.js';
import { QuestionContentPreview } from './QuestionView.jsx';

export function QuestionInfoButton({ entry, onInspect, className }) {
  const label = toPlainText(entry.question.stem) || 'Image question';
  return (
    <button
      type="button"
      className={cn(iconButtonSm, className)}
      aria-haspopup="dialog"
      aria-label={`View question details: ${label}`}
      title="View question details"
      onClick={() => onInspect(entry)}
    >
      <Info size={17} aria-hidden="true" />
    </button>
  );
}

export function QuestionInfoDialog({ entry, onClose }) {
  const global = entry.source === 'global';
  const library = global && entry.library;
  const id = entry.questionId;
  const copyId = global && entry.question.id !== id ? entry.question.id : undefined;
  const detail = useQuery({
    queryKey: global
      ? ['global-bank', library ? 'library-question' : 'question', id, copyId]
      : questionKeys.detail(id),
    queryFn: async ({ signal }) => {
      if (library) return (await globalQuestionApi.preview(id, { signal })).data;
      const response = global
        ? await api.get(`/global-bank/questions/${id}`, { signal, query: { copyId } })
        : await questionApi.get(id);
      return response.data;
    },
  });
  const aiGenerated = detail.data?.aiGenerated ?? entry.question.aiGenerated;
  return (
    <DetailDialog
      title={
        <span className="flex flex-wrap items-center gap-2">
          Question Details
          {library && (
            <span className="border border-border bg-surface-muted px-2 py-1 text-xs font-medium text-text-muted">
              Global bank · Read-only
            </span>
          )}
          {aiGenerated && <AiGeneratedBadge />}
        </span>
      }
      onClose={onClose}
    >
      {detail.isPending && <p role="status">Loading question…</p>}
      <ErrorNotice
        error={detail.error}
        title="Could Not Load Question Details"
        onRetry={detail.refetch}
      />
      {detail.data?.primaryTopicId && (
        <p className="mb-3 text-sm">
          {[
            detail.data.subjectId?.name,
            ...[detail.data.primaryTopicId, detail.data.primarySubtopicId].map(
              (id) => detail.data.topicIds?.find((t) => t.id === id)?.name,
            ),
          ]
            .filter(Boolean)
            .join(' / ')}
        </p>
      )}
      {detail.data && <QuestionContentPreview form={formFromQuestion(detail.data)} />}
    </DetailDialog>
  );
}
