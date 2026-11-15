const RuleConfig = require('../models/RuleConfig');
const { publishControl } = require('./controlPublisher');

/**
 * Hàm thuần: từ số đo và cấu hình trả về lệnh {fan, alarm, power}.
 * Trả null ở chế độ manual (rule engine không can thiệp). So sánh dùng ">" nên bằng ngưỡng chưa tính là vượt.
 */
const decideCommands = (payload, config) => {
    if (config.mode === 'manual') return null;

    const { temperature, humidity, water_leak: leak } = payload;
    const isLeak = Boolean(leak);

    const fanOn = config.fan_rule_enabled && temperature > config.fan_temp_threshold;
    const leakAlarm = config.leak_alarm_enabled && isLeak;
    const humidityAlarm = config.humidity_alarm_enabled && humidity > config.humidity_alert_threshold;
    const powerOff = config.critical_power_enabled && isLeak && temperature > config.critical_temp_threshold;

    return {
        fan: fanOn ? 'ON' : 'OFF',
        alarm: leakAlarm || humidityAlarm ? 'ON' : 'OFF',
        power: powerOff ? 'OFF' : 'ON'
    };
};

const getRuleConfig = async () => (await RuleConfig.findOne()) || RuleConfig.create({});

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
