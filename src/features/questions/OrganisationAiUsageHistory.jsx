import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { platformApi } from '../../api/client.js';
import { DetailDialog } from '../../components/DetailDialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { cn, table } from '../../lib/ui.js';
import { QuestionGenerationQuota } from './QuestionGenerationQuota.jsx';

const generatedTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const questionCount = new Intl.NumberFormat('en-IN');
const sources = { question_bank: 'Question Bank', mock_exam: 'Mock exam' };

export function OrganisationAiUsageHistory({ organisation, onClose }) {
  const [page, setPage] = useState(1);
  const history = useQuery({
    queryKey: ['organisation-ai-usage', organisation.slug, page],
    queryFn: () =>
      platformApi.get(`/organisations/${organisation.slug}/generation-usage`, { query: { page } }),
  });
  const items = history.data?.data ?? [];

  return (
    <DetailDialog title={`${organisation.name} AI usage history`} onClose={onClose}>
      {organisation.aiQuestionQuota && (
        <QuestionGenerationQuota quota={organisation.aiQuestionQuota} showTitle />
      )}
      {history.isPending && (
        <p className="text-sm text-text-muted" role="status">
          Loading usage history…
        </p>
      )}
      <ErrorNotice error={history.error} onRetry={history.refetch} />
      {items.length > 0 && (
        <>
          <div className="overflow-x-auto" role="region" aria-label="AI usage records" tabIndex={0}>
            <table className={cn(table, 'min-w-[24rem]')}>
              <thead>
                <tr>
                  <th scope="col">Generated</th>
                  <th scope="col">Source</th>
                  <th scope="col" className="text-right">
                    Questions used
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap">
                      {item.generatedAt ? (
                        <time dateTime={item.generatedAt}>
                          {generatedTime.format(new Date(item.generatedAt))}
                        </time>
                      ) : (
                        'Date unavailable'
                      )}
                    </td>
                    <td>{sources[item.source] ?? 'Source unavailable'}</td>
                    <td className="text-right tabular-nums">
                      {questionCount.format(item.questionCount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={history.data?.meta?.totalPages} onChange={setPage} />
        </>
      )}
      {history.isSuccess && items.length === 0 && (
        <p className="text-sm text-text-muted">
          This organisation has no completed AI question generation records.
        </p>
      )}
    </DetailDialog>
  );
}
