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
  seriesIsEmpty,
} from '../lib/history.js';
import { useTheme } from './ThemeProvider.jsx';
import { historyToCsv, csvFileName } from '../lib/csv.js';
import { seriesStats } from '../lib/insights.js';
import { formatOneDecimal, formatVnClock } from '../lib/format.js';

function statText(name, unit, st) {
  const f = (v) => formatOneDecimal(v) + ' ' + unit;
  return `${name}: thấp nhất ${f(st.min)} · cao nhất ${f(st.max)} · trung bình ${f(st.avg)}`;
}

// Port selectRange/drawHistory/applyTelemetry (phần biểu đồ) của Frontend/app.js.
// liveReading: object mới cho mỗi lần đo, có `seq` tăng dần do Dashboard gán.
export default function HistoryPanel({ liveReading, rules }) {
  const { theme } = useTheme();
  const [range, setRange] = useState('realtime');
  const [zoomed, setZoomed] = useState(false);
  const [full, setFull] = useState(false);
  // Giữ nguyên object options giữa các lần render (react-chartjs-2 gán lại options khi đổi tham chiếu, làm mất zoom).
  const fanThreshold = rules?.fan_temp_threshold;
  const criticalThreshold = rules?.critical_temp_threshold;
  const chartOptions = useMemo(
    () =>
      buildChartOptions(theme, {
        range,
        onZoomChange: setZoomed,
        thresholds: { fan: fanThreshold, critical: criticalThreshold },
      }),
    [theme, range, fanThreshold, criticalThreshold]
  );
  const [series, setSeries] = useState(EMPTY_SERIES);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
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

  // Toàn màn hình: Esc để thoát, khoá cuộn trang phía sau.
  useEffect(() => {
    if (!full) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setFull(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('overflow-hidden');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('overflow-hidden');
    };
  }, [full]);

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
    if (rangeRef.current !== 'realtime') return;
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
    if (next === 'realtime') {
      setLoading(false); // bỏ spinner của yêu cầu lịch sử đang chờ
      return;
    }
    setLoading(true);

    const res = await apiFetch('/api/history?range=' + encodeURIComponent(next));
    if (!aliveRef.current || requestId !== requestIdRef.current) return; // response cũ
    setLoading(false);
    if (!res.ok || !Array.isArray(res.data)) {
      setSeries(EMPTY_SERIES);
      setMsg(HISTORY_ERROR_MSG);
      return;
    }
    const drawn = rowsToSeries(next, res.data);
    if (seriesIsEmpty(drawn)) {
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

  const tStats = seriesStats(series.temps);
  const hStats = seriesStats(series.hums);
  // Mốc đầu và cuối đang có trên biểu đồ (như guide words của bảng giờ).
  const n = series.labels.length;
  const spanText = n ? `${formatVnClock(series.labels[0])} → ${formatVnClock(series.labels[n - 1])} · ${n} điểm` : 'Chưa có điểm nào';

  return (
    <div id="historyPanel" className={'card shadow-sm p-3 mb-3' + (full ? ' chart-fullscreen' : '')}>
      <div className="board-head">
        <h2 className="section-title">
          <i className="bi bi-graph-up" aria-hidden="true" /> Biểu đồ Lịch sử
        </h2>
      </div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
        <span id="chartSpan" className="chart-span">{spanText}</span>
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
            <i className="bi bi-zoom-out me-1" aria-hidden="true" />
            Đặt lại zoom
          </button>
          <button
            type="button"
            id="fullscreenBtn"
            className="btn btn-outline-secondary btn-sm"
            aria-pressed={full}
            onClick={() => setFull((f) => !f)}
          >
            <i className={'bi me-1 ' + (full ? 'bi-fullscreen-exit' : 'bi-arrows-fullscreen')} aria-hidden="true" />
            {full ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          </button>
          <button type="button" className="btn btn-outline-primary btn-sm" disabled={!canExport} onClick={exportCsv}>
            Xuất CSV
          </button>
        </div>
      </div>
      {loading && (
        <div id="historyLoading" role="status" className="small text-muted mb-2">
          <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
          Đang tải lịch sử...
        </div>
      )}
      <small id="historyMsg" className="d-block text-muted mb-2">{msg}</small>
      <div className="w-100 chart-box" onDoubleClick={resetZoom}>
        <Line id="historyChart" ref={chartRef} data={data} options={chartOptions} />
      </div>
      {tStats && hStats && (
        <div id="historyStats" className="stats-row d-flex flex-wrap gap-2 mt-2 small">
          <span className="stat-chip stat-temp">{statText('Nhiệt độ', '°C', tStats)}</span>
          <span className="stat-chip stat-hum">{statText('Độ ẩm', '%', hStats)}</span>
          <span className="stat-chip">
            {tStats.count} điểm{range === 'realtime' ? ' realtime gần nhất' : ' · ' + RANGE_LABELS[range]}
          </span>
        </div>
      )}
      <small className="d-block text-muted mt-2">
        Lăn chuột trên biểu đồ để phóng to tại con trỏ, kéo để di chuyển, nhấp đúp để đặt lại.
      </small>
    </div>
  );
}
