const path = require('path');

// Giá trị rỗng/không phải chuỗi thì dùng thư mục mặc định Frontend
const pick = (v) => (typeof v === 'string' && v.trim() ? v.trim() : 'Frontend');

// Xác định thư mục giao diện và thư mục chứa config.js (đường dẫn tương đối tính từ gốc repo)
const resolveFrontendPaths = (env, repoRoot) => ({
    frontendDir: path.resolve(repoRoot, pick(env.FRONTEND_DIR)),
    configDir: path.resolve(repoRoot, pick(env.FRONTEND_CONFIG_DIR))
});

module.exports = { resolveFrontendPaths };
