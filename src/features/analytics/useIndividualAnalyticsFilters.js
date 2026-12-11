import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { applyDateRange, readDateRange } from '../../lib/date-range.js';

export function useIndividualAnalyticsFilters() {
  const [params, setParams] = useSearchParams();
  const dates = readDateRange(params);
  const requestedSourceType = params.get('sourceType');
  const sourceType = ['exam', 'mock_exam'].includes(requestedSourceType) ? requestedSourceType : '';
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const [limit, setLimit] = useState(10);

  function setPage(value) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value > 1) next.set('page', value);
        else next.delete('page');
        return next;
      },
      { replace: true },
    );
  }

  return {
    dates,
    sourceType,
    onSourceTypeChange: (value) =>
      setParams((current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('sourceType', value);
        else next.delete('sourceType');
        next.delete('page');
        return next;
      }),
    page,
    limit,
    onDatesChange: (next) => setParams((current) => applyDateRange(current, next)),
    pagination: (total) => ({
      page,
      totalPages: Math.ceil(total / limit),
      pageSize: limit,
      onChange: setPage,
      onPageSizeChange: (size) => {
        setLimit(size);
        setPage(1);
      },
    }),
  };
}
