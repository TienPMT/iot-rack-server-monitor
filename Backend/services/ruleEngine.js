const RuleConfig = require('../models/RuleConfig');
const { publishControl } = require('./controlPublisher');

const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);
// Thiếu số đo (gói lỗi cảm biến) thì coi như không vượt ngưỡng; không dựa vào null > x (null ép thành 0).
const isOver = (value, threshold) => isFiniteNumber(value) && value > threshold;

/**
 * Hàm thuần: từ số đo và cấu hình trả về lệnh {fan, alarm, power}.
 * Trả null ở chế độ manual (rule engine không can thiệp). So sánh dùng ">" nên bằng ngưỡng chưa tính là vượt.
 * Không biết nhiệt độ (gói lỗi cảm biến) thì bỏ khoá fan/power: publishControl giữ giá trị đã gửi trước,
 * để quạt đang chạy không bị tắt chỉ vì DHT22 đọc lỗi.
 */
const decideCommands = (payload, config) => {
    if (config.mode === 'manual') return null;

    const { temperature, humidity, water_leak: leak } = payload;
    const isLeak = Boolean(leak);

    const fanOn = config.fan_rule_enabled && isOver(temperature, config.fan_temp_threshold);
    const leakAlarm = config.leak_alarm_enabled && isLeak;
    const humidityAlarm = config.humidity_alarm_enabled && isOver(humidity, config.humidity_alert_threshold);
    const powerOff = config.critical_power_enabled && isLeak && isOver(temperature, config.critical_temp_threshold);

    const alarm = leakAlarm || humidityAlarm ? 'ON' : 'OFF';
    if (!isFiniteNumber(temperature)) return { alarm };

    return {
        fan: fanOn ? 'ON' : 'OFF',
        alarm,
        power: powerOff ? 'OFF' : 'ON'
    };
};

const DUPLICATE_KEY_ERROR = 11000;
const SINGLETON_FILTER = { singleton: RuleConfig.RULE_CONFIG_SINGLETON };

const findOrCreateRuleConfig = async () => {
    const existing = await RuleConfig.findOne(SINGLETON_FILTER);
    if (existing) return existing;
    // Document tạo trước khi có trường singleton: nhận làm bản chính để giữ ngưỡng đã lưu
    const adopted = await RuleConfig.findOneAndUpdate(
        { singleton: { $exists: false } },
        { $set: SINGLETON_FILTER },
        { sort: { _id: 1 }, returnDocument: 'after' }
    );
    if (adopted) return adopted;
    return RuleConfig.findOneAndUpdate(SINGLETON_FILTER, {}, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
};

// Upsert theo unique index nên gọi đồng thời không tạo 2 document; bên thua (E11000) đọc lại bản đã tạo
const getRuleConfig = async () => {
    try {
        return await findOrCreateRuleConfig();
    } catch (error) {
        if (error.code !== DUPLICATE_KEY_ERROR) throw error;
        return RuleConfig.findOne(SINGLETON_FILTER);
    }
};

const evaluateRules = async (payload) => {
    try {
        const config = await getRuleConfig();
        const cmds = decideCommands(payload, config);
        if (cmds) publishControl(cmds, 'auto');
    } catch (error) {
        console.error('Loi thuc thi Rule Engine:', error.message);
    }
};

module.exports = { evaluateRules, decideCommands, getRuleConfig };
