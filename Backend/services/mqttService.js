const mqtt = require('mqtt');
const config = require('../config/env');
const { recordAck } = require('./latencyService');
const { recordStatus } = require('./deviceStatus');
const { setControlClient } = require('./controlPublisher');
const { handleTelemetry } = require('./telemetryHandler');

const ACK_TOPIC = 'rack01/ack';
const STATUS_TOPIC = 'rack01/status';
const TELEMETRY_TOPIC = 'rack01/telemetry';

const initMQTT = () => {
    const mqttClient = mqtt.connect(config.MQTT_URL, {
        username: config.MQTT_USER,
        password: config.MQTT_PASS,
        clientId: 'nodejs_backend_' + Math.random().toString(16).substr(2, 8)
    });

    setControlClient(mqttClient);

    mqttClient.on('connect', () => {
        console.log('Backend Node.js da ket noi EMQX Cloud!');
        mqttClient.subscribe(TELEMETRY_TOPIC);
        mqttClient.subscribe(ACK_TOPIC);
        mqttClient.subscribe(STATUS_TOPIC);
    });

    // Không in toàn bộ lỗi để tránh lộ thông tin kết nối; chỉ in message
    mqttClient.on('error', (error) => {
        console.error('Loi MQTT:', error.message);
    });

    mqttClient.on('message', async (topic, message) => {
        if (topic === ACK_TOPIC) {
            try {
                await recordAck(JSON.parse(message.toString()));
            } catch (error) {
                console.warn('Bo qua ack khong phai JSON:', error.message);
            }
            return;
        }

        if (topic === STATUS_TOPIC) {
            try {
                await recordStatus(message.toString());
            } catch (error) {
                console.error('Loi luu trang thai thiet bi:', error.message);
            }
            return;
        }

        if (topic === TELEMETRY_TOPIC) {
            await handleTelemetry(message);
        }
    });
};

module.exports = initMQTT;