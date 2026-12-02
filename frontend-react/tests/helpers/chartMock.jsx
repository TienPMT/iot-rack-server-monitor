import React, { forwardRef, useImperativeHandle } from 'react';
import { vi } from 'vitest';

// Thay cho react-chartjs-2 `Line`: ghi lại props cuối cùng và giả lập ref.resetZoom.
// Dùng getter để `chartState.resetZoom = null` có hiệu lực ngay (mô phỏng plugin zoom không có).
export const chartState = {
  props: null,
  resetZoom: vi.fn(),
  reset() {
    this.props = null;
    this.resetZoom = vi.fn();
  },
};

export const Line = forwardRef(function LineMock(props, ref) {
  chartState.props = props;
  useImperativeHandle(ref, () => ({
    get resetZoom() {
      return chartState.resetZoom || undefined;
    },
  }));
  return <canvas id={props.id} data-testid="history-chart" />;
});
