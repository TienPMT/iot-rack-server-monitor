const crypto = require('crypto');
const { recordSent } = require('./latencyService');

const CONTROL_TOPIC = 'rack01/control';
const PUBLISH_OPTIONS = { qos: 1, retain: true };
const DEFAULT_COMMANDS = { fan: 'OFF', alarm: 'OFF', power: 'ON' };
const COMMAND_KEYS = Object.keys(DEFAULT_COMMANDS);

const sameCommands = (a, b) => COMMAND_KEYS.every((key) => a[key] === b[key]);

/**
 * Tạo hàm publishControl gắn với một MQTT client (getClient trả client hiện tại, có thể null).
 * Tách factory để test không cần broker: truyền client giả có phương thức publish.
 * Chỉ publish khi lệnh khác lệnh đã gửi gần nhất; lệnh retain nên thiết bị mới kết nối vẫn nhận trạng thái cuối.
 * cmds có thể thiếu trường (điều khiển tay chỉ gửi fan/alarm): trường thiếu giữ giá trị lệnh gần nhất.
 */
const createControlPublisher = (getClient, { now = Date.now, newId = crypto.randomUUID, onSent = () => {} } = {}) => {
    let lastCommands = null;

    // cmd_id, sent_at chỉ nằm trong payload gửi đi, không nằm trong lastCommands nên không ảnh hưởng so sánh cache.
    const buildPayload = (commands) => ({ ...commands, cmd_id: newId(), sent_at: now() });

    const publishControl = (cmds, source = 'auto') => {
        const client = getClient();
        if (!client) {
            console.error('Khong the publish lenh: chua co ket noi MQTT');
            return false;
        }

        const commands = { ...DEFAULT_COMMANDS, ...(lastCommands || {}), ...cmds };
        if (lastCommands && sameCommands(lastCommands, commands)) return false;

        const previous = lastCommands;
        lastCommands = commands;
        const payload = buildPayload(commands);
        onSent({ cmd_id: payload.cmd_id, source, sent_at: payload.sent_at });
        client.publish(CONTROL_TOPIC, JSON.stringify(payload), PUBLISH_OPTIONS, (err) => {
            if (!err) return;
            // Gửi lỗi thì quên cache để lần sau thử lại
            lastCommands = previous;
            console.error('Loi publish lenh dieu khien:', err.message);
        });
        return true;
    };

    const resetCache = () => { lastCommands = null; };

    return { publishControl, resetCache };
};

let mqttClient = null;
const defaultPublisher = createControlPublisher(() => mqttClient, { onSent: recordSent });

const setControlClient = (client) => { mqttClient = client; };

module.exports = {
    createControlPublisher,
    setControlClient,
    publishControl: defaultPublisher.publishControl,
    CONTROL_TOPIC,
    PUBLISH_OPTIONS
};
