const { getRuleConfig } = require('../services/ruleEngine');
const { publishControl, isControlReady, getLastSent } = require('../services/controlPublisher');
const { validateControl } = require('../utils/controlValidator');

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

        // publishControl gộp trường thiếu với lệnh gần nhất (hoặc mặc định an toàn).
        publishControl(value, 'manual');
        const { commands, cmd_id } = getLastSent();
        res.json({ commands, cmd_id });
    } catch (error) {
        console.error('Loi gui lenh dieu khien:', error.message);
        res.status(500).json({ message: 'Lỗi gửi lệnh điều khiển.' });
    }
};

module.exports = { sendControl };
