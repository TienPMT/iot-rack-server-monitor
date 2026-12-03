const mongoose = require('mongoose');

const AUDIT_ACTIONS = ['rules.update', 'control.manual', 'user.register', 'user.create', 'user.update'];

// Nhật ký thao tác quản trị: ai (actor) làm gì (action) với đối tượng nào (target), chi tiết thay đổi (detail).
const auditLogSchema = new mongoose.Schema({
    at: { type: Date, default: Date.now, index: true },
    actor: { type: String, default: null },
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    target: { type: String, default: null },
    detail: { type: mongoose.Schema.Types.Mixed, default: null }
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
module.exports.AUDIT_ACTIONS = AUDIT_ACTIONS;
