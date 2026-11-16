const { getRuleConfig } = require('../services/ruleEngine');
const { publishControl, isControlReady, getLastSent } = require('../services/controlPublisher');
const { validateControl, CONTROL_FIELDS } = require('../utils/controlValidator');

// Express 5 để req.body là undefined khi request không phải JSON.
const sendControl = async (req, res) => {
    try {
        const { errors, value } = validateControl(req.body ?? {});
        if (errors.length > 0) return res.status(400).json({ message: 'Dữ liệu không hợp lệ.', errors });

        // Rule engine chạy lại mỗi bản tin (~5 s) nên sẽ ghi đè lệnh tay khi mode = auto.
        if ((await getRuleConfig()).mode === 'auto') {
            return res.status(409).json({ message: 'Đang ở chế độ tự động. Hãy chuyển sang chế độ thủ công trước khi điều khiển tay.' });
        }

        if (!isControlReady()) {
            return res.status(503).json({ message: 'Chưa kết nối MQTT, không gửi được lệnh.' });
        }

        const before = getLastSent();
        // Sau khi backend restart chưa biết trạng thái relay: gộp với mặc định có thể tắt nhầm còi đang bật
        if (!before && CONTROL_FIELDS.some((field) => !(field in value))) {
            return res.status(400).json({
                message: 'Chưa có lệnh nào kể từ khi khởi động: hãy gửi đủ cả fan và alarm.',
                errors: CONTROL_FIELDS.filter((field) => !(field in value)).map((field) => `Thiếu ${field}`)
            });
        }

        // publishControl gộp trường thiếu với lệnh gần nhất. Lệnh mới mà cmd_id không đổi = publish lỗi ngay lập tức.
        const published = publishControl(value, 'manual');
        const sent = getLastSent();
        if (!sent || (published && before && sent.cmd_id === before.cmd_id)) {
            return res.status(503).json({ message: 'Không gửi được lệnh tới broker MQTT.' });
        }
        res.json({ commands: sent.commands, cmd_id: sent.cmd_id });
    } catch (error) {
        console.error('Loi gui lenh dieu khien:', error.message);
        res.status(500).json({ message: 'Lỗi gửi lệnh điều khiển.' });
    }
};

module.exports = { sendControl };
