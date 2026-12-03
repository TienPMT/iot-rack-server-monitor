const { getRuleConfig } = require('../services/ruleEngine');
const { publishControl, isControlReady, getLastSent } = require('../services/controlPublisher');
const { validateControl, CONTROL_FIELDS } = require('../utils/controlValidator');
const { parsePagination } = require('../utils/pagination');
const LatencySample = require('../models/LatencySample');
const { recordAudit } = require('../services/auditLog');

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
        const published = publishControl(value, 'manual', req.user.username ?? null);
        const sent = getLastSent();
        if (!sent || (published && before && sent.cmd_id === before.cmd_id)) {
            return res.status(503).json({ message: 'Không gửi được lệnh tới broker MQTT.' });
        }
        // Lệnh trùng lệnh vừa gửi thì không publish: không ghi nhật ký kẻo gán nhầm cmd_id của lệnh trước.
        if (published) {
            await recordAudit({ actor: req.user.username ?? null, action: 'control.manual', target: sent.cmd_id, detail: sent.commands });
        }
        res.json({ commands: sent.commands, cmd_id: sent.cmd_id });
    } catch (error) {
        console.error('Loi gui lenh dieu khien:', error.message);
        res.status(500).json({ message: 'Lỗi gửi lệnh điều khiển.' });
    }
};

// Chưa gửi lệnh nào (hoặc mẫu đã hết hạn TTL): trả cùng các khoá với giá trị null để client không phải phân nhánh theo shape.
const EMPTY_LAST_COMMAND = Object.freeze({
    commands: null, cmd_id: null, sent_at: null, source: null, acked_at: null, actor: null
});

// Chỉ lấy mẫu có commands: mẫu cũ trước khi lưu lịch sử lệnh không biết đã gửi lệnh gì.
const HAS_COMMANDS = { commands: { $type: 'object' } };
const COMMAND_FIELDS = '-_id cmd_id commands source actor sent_at acked_at latency_ms';
const NEWEST_FIRST = { sent_at: -1, _id: -1 };

// Lệnh gần nhất backend đã publish (tự động hoặc thủ công), đọc từ MongoDB nên còn sau khi backend restart.
const getLastCommand = async (req, res) => {
    try {
        const last = await LatencySample.findOne(HAS_COMMANDS).select(COMMAND_FIELDS).sort(NEWEST_FIRST).lean();
        if (!last) return res.json(EMPTY_LAST_COMMAND);
        const { commands, cmd_id, sent_at, source, acked_at, actor } = last;
        res.json({ commands, cmd_id, sent_at, source, acked_at, actor });
    } catch (error) {
        console.error('Loi lay lenh gan nhat:', error.message);
        res.status(500).json({ message: 'Loi may chu.' });
    }
};

// Lịch sử lệnh đã gửi, mới nhất trước, phân trang (chỉ admin).
const getCommandHistory = async (req, res) => {
    const { error, page, limit, skip } = parsePagination(req.query);
    if (error) return res.status(400).json({ message: error });

    try {
        const [items, total] = await Promise.all([
            LatencySample.find(HAS_COMMANDS).select(COMMAND_FIELDS).sort(NEWEST_FIRST).skip(skip).limit(limit).lean(),
            LatencySample.countDocuments(HAS_COMMANDS)
        ]);
        res.json({ items, page, limit, total });
    } catch (err) {
        console.error('Loi lay lich su lenh:', err.message);
        res.status(500).json({ message: 'Loi may chu.' });
    }
};

module.exports = { sendControl, getLastCommand, getCommandHistory };
