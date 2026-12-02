import { describe, it, expect } from 'vitest';
import { chartSpanText } from '../src/lib/history.js';

// 2026-12-02 11:06 giờ Việt Nam = 04:06Z.
const at = (iso) => Date.parse(iso);

describe('chartSpanText', () => {
  it('shows clock only when the span stays within one day', () => {
    const s = { labels: [at('2026-12-02T03:08:00Z'), at('2026-12-02T04:08:00Z')], temps: [30, 31], hums: [70, 71] };
    expect(chartSpanText(s)).toBe('10:08 → 11:08 · 2 điểm');
  });

  it('adds the date when the span is a day or more, so 24h/7d never read as 11:06 → 11:06', () => {
    const s = { labels: [at('2026-12-01T04:06:00Z'), at('2026-12-02T04:06:00Z')], temps: [30, 31], hums: [70, 71] };
    expect(chartSpanText(s)).toBe('11:06 01/12 → 11:06 02/12 · 2 điểm');
  });

  it('counts only points with a real reading, not gap rows', () => {
    const s = {
      labels: [at('2026-12-02T03:00:00Z'), at('2026-12-02T03:30:00Z'), at('2026-12-02T04:00:00Z')],
      temps: [30, null, null],
      hums: [70, null, 72],
    };
    expect(chartSpanText(s)).toBe('10:00 → 11:00 · 2 điểm');
  });

  it('empty series', () => {
    expect(chartSpanText({ labels: [], temps: [], hums: [] })).toBe('Chưa có điểm nào');
  });
});
