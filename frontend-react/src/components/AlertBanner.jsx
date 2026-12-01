import { alertsFor } from '../lib/insights.js';

// Dải cảnh báo dưới thanh trạng thái: rò nước, vượt ngưỡng nhiệt độ/độ ẩm (theo rules), lỗi cảm biến.
// Ẩn hẳn khi mọi thứ bình thường.
export default function AlertBanner({ reading, rules }) {
  const alerts = alertsFor(reading, rules);
  if (!alerts.length) return null;
  const critical = alerts[0].level === 'critical';
  return (
    <div
      id="alertBanner"
      className={'alert rack-alert d-flex gap-3 align-items-start mb-3 ' + (critical ? 'alert-danger' : 'alert-warning')}
      role="alert"
    >
      <i
        className={'bi fs-4 ' + (critical ? 'bi-exclamation-octagon-fill' : 'bi-exclamation-triangle-fill')}
        aria-hidden="true"
      />
      <div>
        <strong>{critical ? 'Cảnh báo nguy hiểm' : 'Cảnh báo'}</strong>
        <ul className="mb-0 ps-3">
          {alerts.map((a) => (
            <li key={a.key}>{a.text}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
