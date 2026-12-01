import mqtt from 'mqtt';

// Chỉ file này import `mqtt` (để test mock một chỗ).
export const connectMqtt = (url, opts) => mqtt.connect(url, opts);
