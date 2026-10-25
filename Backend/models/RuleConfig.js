const mongoose = require('mongoose');

const ruleSchema = new mongoose.Schema({
    fan_temp_threshold: { type: Number, default: 45.0 },
    critical_temp_threshold: { type: Number, default: 50.0 }
});

module.exports = mongoose.model('RuleConfig', ruleSchema);