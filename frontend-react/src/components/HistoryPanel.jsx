import { useEffect, useMemo, useRef, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { apiFetch } from '../lib/apiFetch.js';
import { buildChartOptions, datasetStyles } from '../lib/chartSetup.js';
import {
  HISTORY_RANGES,
  RANGE_LABELS,
  HISTORY_EMPTY_MSG,
  HISTORY_ERROR_MSG,
  EMPTY_SERIES,
  rowsToSeries,
  appendPoint,
} from '../lib/history.js';
import { useTheme } from './ThemeProvider.jsx';
import { historyToCsv, csvFileName } from '../lib/csv.js';

// Port selectRange/drawHistory/applyTelemetry (phần biểu đồ) của Frontend/app.js.
// liveReading: object mới cho mỗi lần đo, có `seq` tăng dần do Dashboard gán.
export default function HistoryPanel({ liveReading }) {
  const { theme } = useTheme();
  const [range, setRange] = useState('realtime');
  const [zoomed, setZoomed] = useState(false);
  // Giữ nguyên object options giữa các lần render (react-chartjs-2 gán lại options khi đổi tham chiếu, làm mất zoom).
  const chartOptions = useMemo(
    () => buildChartOptions(theme, { range, onZoomChange: setZoomed }),
    [theme, range]
  );
  const [series, setSeries] = useState(EMPTY_SERIES);
  const [msg, setMsg] = useState('');
  const requestIdRef = useRef(0);
  const rangeRef = useRef('realtime');
  const lastSeqRef = useRef(0);
  const chartRef = useRef(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const resetZoom = () => {
    chartRef.current?.resetZoom?.();
    setZoomed(false);
  };

  // Đổi theme tạo options mới nên biểu đồ về khung đầy đủ.
  useEffect(() => {
    setZoomed(false);
  }, [theme]);

  const canExport = range !== 'realtime' && series.rows.length > 0;

  function exportCsv() {
    if (!canExport) return;
    const blob = new Blob([historyToCsv(series.rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = csvFileName(range, new Date());
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    if (!liveReading || liveReading.seq === lastSeqRef.current) return;
    lastSeqRef.current = liveReading.seq;
    if (rangeRef.current !== 'realtime' || liveReading.sensor_error) return;
    const now = new Date();
    setSeries((s) => appendPoint(s, liveReading, now));
  }, [liveReading]);

  async function selectRange(next) {
    if (!HISTORY_RANGES.includes(next)) return;
    if (next === 'realtime' && rangeRef.current === 'realtime') return; // đang live: giữ điểm đã có
    const requestId = ++requestIdRef.current;
    rangeRef.current = next;
    setRange(next);
    setMsg('');
    resetZoom();
    setSeries(EMPTY_SERIES);
    if (next === 'realtime') return;

    const res = await apiFetch('/api/history?range=' + encodeURIComponent(next));
    if (!aliveRef.current || requestId !== requestIdRef.current) return; // response cũ
    if (!res.ok || !Array.isArray(res.data)) {
      setSeries(EMPTY_SERIES);
      setMsg(HISTORY_ERROR_MSG);
      return;
    }
    const drawn = rowsToSeries(next, res.data);
    if (drawn.labels.length === 0) {
      setSeries(EMPTY_SERIES);
      setMsg(HISTORY_EMPTY_MSG);
      return;
    }
    setSeries(drawn);
  }

  const data = {
    labels: series.labels,
    datasets: [
      { ...datasetStyles[0], data: series.temps },
      { ...datasetStyles[1], data: series.hums },
    ],
  };

  return (
    <div className="card shadow-sm p-3 mb-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
        <h5 className="mb-0">Biểu đồ Lịch sử</h5>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="btn-group btn-group-sm flex-wrap">
            {HISTORY_RANGES.map((r) => (
              <button
                key={r}
                type="button"
                data-range={r}
                className={'btn btn-outline-secondary' + (range === r ? ' active' : '')}
                onClick={() => selectRange(r)}
              >
                {RANGE_LABELS[r]}
              </button>
            ))}
          </div>
          <button
            type="button"
            id="resetZoomBtn"
            className="btn btn-outline-secondary btn-sm"
            disabled={!zoomed}
            onClick={resetZoom}
          >
            Đặt lại zoom
          </button>
          <button type="button" className="btn btn-outline-primary btn-sm" disabled={!canExport} onClick={exportCsv}>
            Xuất CSV
          </button>
        </div>
      </div>
      <small id="historyMsg" className="d-block text-muted mb-2">{msg}</small>
      <div className="w-100 chart-box" onDoubleClick={resetZoom}>
        <Line id="historyChart" ref={chartRef} data={data} options={chartOptions} />
      </div>
      <small className="d-block text-muted mt-2">
        Lăn chuột trên biểu đồ để phóng to tại con trỏ, kéo để di chuyển, nhấp đúp để đặt lại.
      </small>
    </div>
  );
}
