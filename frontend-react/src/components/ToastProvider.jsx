import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { setApiErrorHandler } from '../lib/apiFetch.js';

export const TOAST_DURATION_MS = 5000;

const ToastContext = createContext({ notify: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const listRef = useRef([]);
  const timersRef = useRef(new Map());
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    window.clearTimeout(timersRef.current.get(id));
    timersRef.current.delete(id);
    listRef.current = listRef.current.filter((t) => t.id !== id);
    setToasts(listRef.current);
  }, []);

  const notify = useCallback(
    (kind, text) => {
      if (listRef.current.some((t) => t.text === text)) return;
      idRef.current += 1;
      const id = idRef.current;
      listRef.current = [...listRef.current, { id, kind, text }];
      setToasts(listRef.current);
      timersRef.current.set(id, window.setTimeout(() => dismiss(id), TOAST_DURATION_MS));
    },
    [dismiss]
  );

  useEffect(() => {
    setApiErrorHandler(notify);
    return () => setApiErrorHandler(null);
  }, [notify]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-container position-fixed bottom-0 end-0 p-3">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={'toast show align-items-center border-0 text-bg-' + t.kind}
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
          >
            <div className="d-flex">
              <div className="toast-body">{t.text}</div>
              <button
                type="button"
                className="btn-close btn-close-white me-2 m-auto"
                aria-label="Đóng"
                onClick={() => dismiss(t.id)}
              />
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
