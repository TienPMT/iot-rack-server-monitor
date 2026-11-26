import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/apiFetch.js';

// Port loadRules() của Frontend/app.js. Lỗi giữ nguyên rules cũ; loadFailed chỉ bật khi chưa từng tải được.
export function useRules() {
  const [state, setState] = useState({ rules: null, loaded: false, loadFailed: false });
  const loadedRef = useRef(false);
  const aliveRef = useRef(true);

  const reload = useCallback(async () => {
    const res = await apiFetch('/api/rules');
    if (!aliveRef.current) return;
    if (res.ok && res.data && typeof res.data === 'object') {
      loadedRef.current = true;
      setState({ rules: res.data, loaded: true, loadFailed: false });
    } else if (!loadedRef.current) {
      setState((s) => ({ ...s, loadFailed: true }));
    }
  }, []);

  const setRules = useCallback((rules) => {
    setState((s) => ({ ...s, rules }));
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    reload();
    return () => {
      aliveRef.current = false;
    };
  }, [reload]);

  return { ...state, reload, setRules };
}
