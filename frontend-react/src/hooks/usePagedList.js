import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/apiFetch.js';

// Tải một danh sách phân trang {items, page, limit, total} từ pathFor(page).
// phase: loading | ready | error; data giữ trang cũ trong lúc tải trang mới. reload() tải lại trang hiện tại.
export function usePagedList(pathFor) {
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ phase: 'loading', data: null });

  useEffect(() => {
    let alive = true;
    setState((prev) => ({ phase: 'loading', data: prev.data }));
    apiFetch(pathFor(page)).then((res) => {
      if (!alive) return;
      if (res.ok && res.data && Array.isArray(res.data.items)) setState({ phase: 'ready', data: res.data });
      else setState({ phase: 'error', data: null });
    });
    return () => {
      alive = false;
    };
  }, [pathFor, page, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  return { page, setPage, phase: state.phase, data: state.data, reload };
}
