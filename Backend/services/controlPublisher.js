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
    let lastCmdId = null;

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
        const previousCmdId = lastCmdId;
        lastCommands = commands;
        const payload = buildPayload(commands);
        lastCmdId = payload.cmd_id;
        onSent({ cmd_id: payload.cmd_id, source, sent_at: payload.sent_at });
        client.publish(CONTROL_TOPIC, JSON.stringify(payload), PUBLISH_OPTIONS, (err) => {
            if (!err) return;
            console.error('Loi publish lenh dieu khien:', err.message);
            // Lỗi tới muộn sau khi đã có lệnh mới hơn thì không lùi cache (sẽ xoá mất lệnh mới)
            if (lastCmdId !== payload.cmd_id) return;
            // Gửi lỗi thì quên cache để lần sau thử lại
            lastCommands = previous;
            lastCmdId = previousCmdId;
        });
        return true;
    };

    const resetCache = () => { lastCommands = null; lastCmdId = null; };
    const isReady = () => Boolean(getClient());
    // Bản sao lệnh + cmd_id đã gửi gần nhất (null nếu chưa gửi) để controller không đụng vào biến nội bộ.
    const getLastSent = () => (lastCommands ? { commands: { ...lastCommands }, cmd_id: lastCmdId } : null);

    return { publishControl, resetCache, isReady, getLastSent };
};

let mqttClient = null;
const defaultPublisher = createControlPublisher(() => mqttClient, { onSent: recordSent });

const setControlClient = (client) => { mqttClient = client; };

module.exports = {
    createControlPublisher,
    setControlClient,
    publishControl: defaultPublisher.publishControl,
    resetControlCache: defaultPublisher.resetCache,
    isControlReady: defaultPublisher.isReady,
    getLastSent: defaultPublisher.getLastSent,
    CONTROL_TOPIC,
    PUBLISH_OPTIONS
};
