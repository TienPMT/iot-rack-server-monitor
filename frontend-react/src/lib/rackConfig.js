// Cấu hình MQTT lấy lúc chạy từ window.RACK_CONFIG (do <script src="config.js"> nạp vào, không bundle).
export const DEFAULT_TELEMETRY_TOPIC = 'rack01/telemetry';

export function getRackConfig() {
  return window.RACK_CONFIG || null;
}
