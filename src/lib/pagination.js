import { useState } from 'react';

export const PAGE_SIZES = [5, 10, 20, 50, 100];

export function readPageSize(value) {
  const size = Number(value);
  return PAGE_SIZES.includes(size) ? size : 20;
}

export function useLocalPagination(items, resetKey) {
  const [pageSize, setPageSize] = useState(20);
  const [navigation, setNavigation] = useState({ page: 1, resetKey });
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = navigation.resetKey === resetKey ? Math.min(navigation.page, totalPages) : 1;
  function onChange(next) {
    setNavigation({ page: next, resetKey });
  }
  return {
    rows: items.slice((page - 1) * pageSize, page * pageSize),
    controls: {
      page,
      totalPages,
      pageSize,
      onChange,
      onPageSizeChange: (size) => {
        setPageSize(size);
        onChange(1);
      },
    },
  };
}
