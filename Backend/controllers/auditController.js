const AuditLog = require('../models/AuditLog');
const { parsePagination } = require('../utils/pagination');

const NEWEST_FIRST = { at: -1, _id: -1 };

const toPublicEntry = ({ _id, at, actor, action, target, detail }) => ({ id: String(_id), at, actor, action, target, detail });

// Nhật ký thao tác, mới nhất trước, phân trang (chỉ admin).
const getAuditLog = async (req, res) => {
    const { error, page, limit, skip } = parsePagination(req.query);
    if (error) return res.status(400).json({ message: error });

    try {
        const [entries, total] = await Promise.all([
            AuditLog.find().sort(NEWEST_FIRST).skip(skip).limit(limit).lean(),
            AuditLog.countDocuments()
        ]);
        res.json({ items: entries.map(toPublicEntry), page, limit, total });
    } catch (err) {
        console.error('Loi lay nhat ky thao tac:', err.message);
        res.status(500).json({ message: 'Loi may chu.' });
    }
};

module.exports = { getAuditLog };
