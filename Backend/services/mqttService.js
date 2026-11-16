const mqtt = require('mqtt');
const config = require('../config/env');
const SensorData = require('../models/SensorData');
const { evaluateRules } = require('./ruleEngine');
const { recordAck } = require('./latencyService');
const { recordStatus } = require('./deviceStatus');
const { setControlClient } = require('./controlPublisher');
const { validateTelemetry } = require('../utils/telemetryValidator');

const ACK_TOPIC = 'rack01/ack';
const STATUS_TOPIC = 'rack01/status';

const initMQTT = () => {
    const mqttClient = mqtt.connect(config.MQTT_URL, {
        username: config.MQTT_USER,
        password: config.MQTT_PASS,
        clientId: 'nodejs_backend_' + Math.random().toString(16).substr(2, 8)
    });

    setControlClient(mqttClient);

    mqttClient.on('connect', () => {
        console.log('Backend Node.js da ket noi EMQX Cloud!');
        mqttClient.subscribe('rack01/telemetry');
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

        if (topic === 'rack01/telemetry') {
            try {
                const payload = JSON.parse(message.toString());

                // Bỏ qua dữ liệu sai dải/kiểu trước khi lưu và trước rule engine
                const { ok, errors } = validateTelemetry(payload);
                if (!ok) {
                    console.warn('Bo qua telemetry khong hop le:', errors.join('; '));
                    return;
                }
                console.log('Nhan duoc du lieu moi:', payload);

                // Ghi lịch sử vào Database
                const newData = new SensorData({
                    temperature: payload.temperature,
                    humidity: payload.humidity,
                    water_leak: payload.water_leak
                });
                await newData.save();
                console.log('Da luu thanh cong vao CSDL!');

                // Kích hoạt Rule Engine ngay sau khi có dữ liệu mới
                await evaluateRules(payload);

            } catch (error) {
                console.error('Loi xu ly du lieu:', error.message);
            }
        }
    });
};

module.exports = initMQTT;