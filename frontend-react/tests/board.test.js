import { describe, it, expect } from 'vitest';
import { boardRows, alertOnsets, commandEvent, BOARD_MAX } from '../src/lib/board.js';

describe('boardRows', () => {
  it('maps server device events to rows with exact offline duration', () => {
    const rows = boardRows({
      deviceEvents: [
        { status: 'online', at: '2026-11-17T00:00:00.000Z', offline_duration_ms: 95000 },
        { status: 'offline', at: '2026-11-16T23:58:25.000Z', offline_duration_ms: null },
        { status: 'weird', at: '2026-11-16T20:00:00.000Z' },
      ],
    });
    expect(rows.map((r) => [r.text, r.status, r.tone])).toEqual([
      ['Thiết bị trực tuyến lại', 'Sau 1 phút 35 giây', 'ok'],
      ['Mất kết nối thiết bị', 'Mất kết nối', 'crit'],
      ['Chưa rõ trạng thái thiết bị', 'Chưa rõ', 'idle'],
    ]);
    expect(rows[0].source).toBe('server');
  });

  it('merges session events with server events, newest first, capped', () => {
    const rows = boardRows({
      deviceEvents: [{ status: 'offline', at: '2026-11-30T10:00:00.000Z' }],
      sessionEvents: [
        { kind: 'alert', at: Date.parse('2026-11-30T10:05:00.000Z'), level: 'warn', text: 'Nhiệt độ 31.2 °C vượt ngưỡng bật quạt 30 °C' },
        { kind: 'command', at: Date.parse('2026-11-30T09:00:00.000Z'), fan: 'ON', alarm: 'OFF', cmdId: '7f2a' },
      ],
    });
    expect(rows.map((r) => r.status)).toEqual(['Cảnh báo', 'Mất kết nối', 'Đã xác nhận']);
    expect(rows[2].text).toBe('Lệnh tay: quạt BẬT, còi TẮT · cmd_id 7f2a');
    expect(rows[0].source).toBe('session');

    const many = Array.from({ length: BOARD_MAX + 5 }, (_, i) => ({ kind: 'alert', at: i, level: 'warn', text: 'x' + i }));
    expect(boardRows({ sessionEvents: many })).toHaveLength(BOARD_MAX);
  });

  it('critical alerts read as danger; missing inputs give an empty board', () => {
    expect(boardRows({ sessionEvents: [{ kind: 'alert', at: 1, level: 'critical', text: 'Rò nước' }] })[0]).toMatchObject({
      status: 'Nguy hiểm',
      tone: 'crit',
    });
    expect(boardRows({})).toEqual([]);
    expect(boardRows({ deviceEvents: 'nope' })).toEqual([]);
  });
});

describe('alertOnsets', () => {
  it('returns only alerts that were not active before', () => {
    const prev = ['temp'];
    const alerts = [
      { key: 'leak', level: 'critical', text: 'Phát hiện rò nước trong tủ rack' },
      { key: 'temp', level: 'warn', text: 'Nhiệt độ cao' },
    ];
    expect(alertOnsets(prev, alerts, 5)).toEqual([
      { kind: 'alert', at: 5, key: 'leak', level: 'critical', text: 'Phát hiện rò nước trong tủ rack' },
    ]);
    expect(alertOnsets([], [], 5)).toEqual([]);
  });
});

describe('commandEvent', () => {
  it('builds an event only from a server-confirmed command', () => {
    const ok = { ok: true, status: 200, data: { commands: { fan: 'ON', alarm: 'OFF' }, cmd_id: 'abc' } };
    expect(commandEvent(ok, 9)).toEqual({ kind: 'command', at: 9, fan: 'ON', alarm: 'OFF', cmdId: 'abc' });
    expect(commandEvent({ ok: false, status: 409, data: {} }, 9)).toBeNull();
    expect(commandEvent({ ok: true, status: 200, data: { commands: { fan: 'ON' } } }, 9)).toBeNull();
  });
});

describe('formatVnDate', () => {
  it('formats day/month in Vietnam time', async () => {
    const { formatVnDate } = await import('../src/lib/format.js');
    expect(formatVnDate('2026-11-30T18:00:00Z')).toBe('01/12');
  });
});
