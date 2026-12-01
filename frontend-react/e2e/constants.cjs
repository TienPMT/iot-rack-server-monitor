// Cổng 9 trên loopback: Chrome chặn sẵn (net::ERR_UNSAFE_PORT), nên kết nối MQTT luôn thất bại
// mà không có gói nào ra mạng, trừ khi test mock WebSocket bằng page.routeWebSocket.
module.exports = {
  E2E_PORT: 4317,
  E2E_MQTT_URL: 'ws://127.0.0.1:9/mqtt',
};
