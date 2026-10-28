import { useState, useEffect } from 'react';

/**
 * Client-side pagination for a list.
 * - `resetKey`: pass anything that changes when search / filters / tab change; the page goes back to 1.
 * - The page is clamped, so deleting the last row on the last page never shows an empty page.
 */
const usePagination = (items = [], perPage = 10, resetKey = '') => {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(page, totalPages);
  const pageItems = items.slice((current - 1) * perPage, current * perPage);

  return { page: current, setPage, totalPages, pageItems };
};

export default usePagination;
