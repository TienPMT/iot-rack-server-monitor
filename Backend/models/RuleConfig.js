const mongoose = require('mongoose');

const RULE_MODES = ['auto', 'manual'];
// Khoá cố định để chỉ có đúng một document cấu hình (unique index bên dưới)
const RULE_CONFIG_SINGLETON = 'main';

const ruleSchema = new mongoose.Schema({
    fan_temp_threshold: { type: Number, default: 45.0 },
    critical_temp_threshold: { type: Number, default: 50.0 },
    humidity_alert_threshold: { type: Number, default: 85 },
    fan_rule_enabled: { type: Boolean, default: true },
    leak_alarm_enabled: { type: Boolean, default: true },
    humidity_alarm_enabled: { type: Boolean, default: true },
    critical_power_enabled: { type: Boolean, default: true },
    mode: { type: String, enum: RULE_MODES, default: 'auto' },
    singleton: { type: String, default: RULE_CONFIG_SINGLETON }
});
// Partial: document cũ chưa có trường này không làm hỏng việc tạo index
ruleSchema.index({ singleton: 1 }, { unique: true, partialFilterExpression: { singleton: { $exists: true } } });

module.exports = mongoose.model('RuleConfig', ruleSchema);
module.exports.RULE_MODES = RULE_MODES;
module.exports.RULE_CONFIG_SINGLETON = RULE_CONFIG_SINGLETON;
