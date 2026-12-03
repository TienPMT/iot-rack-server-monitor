import { useEffect } from 'react';
import { unlockAudio } from '../lib/notify.js';

export const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'keydown'];
const OPTIONS = { capture: true };

// Mở khoá âm thanh ở lần thao tác đầu tiên bất kỳ trên trang (kể cả trang Đăng nhập).
// Trình duyệt di động chỉ cho phát tiếng bíp sau một thao tác của người dùng.
export function useAudioUnlock() {
  useEffect(() => {
    let done = false;
    const remove = () => UNLOCK_EVENTS.forEach((name) => window.removeEventListener(name, onEvent, OPTIONS));
    function onEvent() {
      if (done) return;
      unlockAudio().then((ok) => {
        // Context còn suspended thì giữ listener để thử lại ở thao tác sau.
        if (ok && !done) {
          done = true;
          remove();
        }
      });
    }
    UNLOCK_EVENTS.forEach((name) => window.addEventListener(name, onEvent, OPTIONS));
    return () => {
      done = true;
      remove();
    };
  }, []);
}
