import { useEffect, useState } from 'react';

// Thời điểm hiện tại (ms), cập nhật mỗi periodMs để chữ "x giây trước" tự chạy.
export function useNow(periodMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), periodMs);
    return () => window.clearInterval(id);
  }, [periodMs]);
  return now;
}
