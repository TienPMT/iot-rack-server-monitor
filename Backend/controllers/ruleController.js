const RuleConfig = require('../models/RuleConfig');
const { getRuleConfig } = require('../services/ruleEngine');
const { validateRuleUpdate } = require('../utils/ruleValidator');
const { recordAudit, diffFields } = require('../services/auditLog');

const getRules = async (req, res) => {
    try {
        res.json(await getRuleConfig());
    } catch (error) {
        console.error('Loi doc cau hinh luat:', error.message);
        res.status(500).json({ message: 'Lỗi truy xuất cấu hình luật.' });
    }
};

const updateRules = async (req, res) => {
    try {
        const current = (await getRuleConfig()).toObject();
        const { errors, value } = validateRuleUpdate(req.body, current);
        if (errors.length > 0) return res.status(400).json({ message: 'Dữ liệu không hợp lệ.', errors });

        const updated = await RuleConfig.findOneAndUpdate({ _id: current._id }, { $set: value }, { returnDocument: 'after' });
        // Chỉ ghi nhật ký khi có trường thực sự đổi giá trị
        const changes = diffFields(current, value, Object.keys(value));
        if (Object.keys(changes).length > 0) {
            await recordAudit({ actor: req.user.username ?? null, action: 'rules.update', target: 'rules', detail: changes });
        }
        res.json(updated);
    } catch (error) {
        console.error('Loi cap nhat cau hinh luat:', error.message);
        res.status(500).json({ message: 'Lỗi cập nhật cấu hình luật.' });
    }
};

module.exports = { getRules, updateRules };
