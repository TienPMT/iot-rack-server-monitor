const { USER_ROLES, USER_STATUSES } = require('../models/User');
const { validateRegistration } = require('./credentialValidator');

const UPDATABLE_FIELDS = ['role', 'status'];
const DEFAULT_ROLE = 'user';

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Body của POST /api/users: username/password như /api/register, role tùy chọn (mặc định user).
 * @returns {{ error: string|null, value: object }}
 */
const validateUserCreate = (body) => {
    const { username, password, role = DEFAULT_ROLE } = isPlainObject(body) ? body : {};
    const credentialError = validateRegistration({ username, password });
    if (credentialError) return { error: credentialError, value: {} };
    if (!USER_ROLES.includes(role)) return { error: `role phải là một trong: ${USER_ROLES.join(', ')}.`, value: {} };
    return { error: null, value: { username, password, role } };
};

/**
 * Body của PATCH /api/users/:id: chỉ role và/hoặc status, ít nhất một trường, trường lạ bị từ chối.
 * @returns {{ errors: string[], value: object }}
 */
const validateUserUpdate = (body) => {
    if (!isPlainObject(body) || Object.keys(body).length === 0) {
        return { errors: ['Body phải là object có role hoặc status.'], value: {} };
    }
    const errors = Object.keys(body)
        .filter((key) => !UPDATABLE_FIELDS.includes(key))
        .map((key) => `Trường không hợp lệ: ${key}`);
    const value = {};
    if ('role' in body) {
        if (USER_ROLES.includes(body.role)) value.role = body.role;
        else errors.push(`role phải là một trong: ${USER_ROLES.join(', ')}.`);
    }
    if ('status' in body) {
        if (USER_STATUSES.includes(body.status)) value.status = body.status;
        else errors.push(`status phải là một trong: ${USER_STATUSES.join(', ')}.`);
    }
    return { errors, value };
};

module.exports = { validateUserCreate, validateUserUpdate, UPDATABLE_FIELDS };
