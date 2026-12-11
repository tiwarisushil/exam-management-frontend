import { useQuery } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { api } from '../../api/client.js';
import { questionApi } from '../../api/endpoints.js';
import { DetailDialog } from '../../components/DetailDialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { toPlainText } from '../../lib/rich-text.js';
import { cn, iconButtonSm } from '../../lib/ui.js';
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
  const id = entry.questionId;
  const copyId = global && entry.question.id !== id ? entry.question.id : undefined;
  const detail = useQuery({
    queryKey: global ? ['global-bank', 'question', id, copyId] : questionKeys.detail(id),
    queryFn: async ({ signal }) => {
      const response = global
        ? await api.get(`/global-bank/questions/${id}`, { signal, query: { copyId } })
        : await questionApi.get(id);
      return response.data;
    },
  });
  return (
    <DetailDialog title="Question details" onClose={onClose}>
      {detail.isPending && <p role="status">Loading question…</p>}
      <ErrorNotice
        error={detail.error}
        title="Could not load question details"
        onRetry={detail.refetch}
      />
      {detail.data && <QuestionContentPreview form={formFromQuestion(detail.data)} />}
    </DetailDialog>
  );
}
