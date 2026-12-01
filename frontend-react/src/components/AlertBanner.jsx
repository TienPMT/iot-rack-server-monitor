// Dải cảnh báo dưới dải trạng thái: mất kết nối/mất dữ liệu, rò nước, lỗi cảm biến, vượt ngưỡng (theo rules).
// Ẩn hẳn khi mọi thứ bình thường.
export default function AlertBanner({ alerts }) {
  if (!alerts.length) return null;
  const critical = alerts[0].level === 'critical';
  return (
    <div
      id="alertBanner"
      className={'alert rack-alert d-flex gap-2 align-items-start mb-3 ' + (critical ? 'alert-danger' : 'alert-warning')}
      role="alert"
    >
      <i
        className={'bi alert-icon ' + (critical ? 'bi-exclamation-octagon-fill' : 'bi-exclamation-triangle-fill')}
        aria-hidden="true"
      />
      <div>
        <div className="alert-title">{critical ? 'Cảnh báo nguy hiểm' : 'Cảnh báo'}</div>
        <ul className="alert-list mb-0 ps-3">
          {alerts.map((a) => (
            <li key={a.key}>{a.text}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
