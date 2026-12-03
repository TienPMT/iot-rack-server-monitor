const AuditLog = require('../models/AuditLog');

/**
 * Ghi một dòng nhật ký thao tác sau khi thao tác chính đã thành công.
 * Lỗi ghi chỉ được log: không bao giờ làm hỏng request của người dùng.
 */
const recordAudit = async ({ actor = null, action, target = null, detail = null }) => {
    try {
        await AuditLog.create({ actor, action, target, detail });
    } catch (error) {
        console.error('Loi ghi nhat ky thao tac:', error.message);
    }
};

/** Các trường có giá trị đổi khác: { field: { from, to } }. */
const diffFields = (before, after, fields) => Object.fromEntries(
    fields.filter((field) => field in after && before[field] !== after[field])
        .map((field) => [field, { from: before[field] ?? null, to: after[field] }])
);

module.exports = { recordAudit, diffFields };
