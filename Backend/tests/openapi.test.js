const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const router = require('../routes/api');

const SPEC_PATH = process.env.OPENAPI_SPEC_PATH || path.join(__dirname, '..', '..', 'docs', 'api', 'openapi.json');
const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];
const loadSpec = () => JSON.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
// Router Express 5 gắn mọi route vào router.stack, mỗi layer có route.path, route.methods và route.stack (middleware theo thứ tự).
const key = (method, routePath) => `${method.toUpperCase()} ${routePath}`;
// Tham số đường dẫn Express (:id) được viết theo kiểu OpenAPI ({id}) trong spec.
const toSpecPath = (routePath) => routePath.replace(/:(\w+)/g, '{$1}');

const routerOperations = () => router.stack.filter((layer) => layer.route).flatMap((layer) =>
    Object.keys(layer.route.methods).map((method) => ({
        key: key(method, toSpecPath(layer.route.path)),
        middlewares: layer.route.stack.map((l) => l.handle.name)
    })));

const specOperations = () => Object.entries(loadSpec().paths).flatMap(([p, item]) =>
    Object.keys(item).filter((m) => HTTP_METHODS.includes(m)).map((method) => ({ key: key(method, p), op: item[method] })));

const sorted = (items) => items.map((i) => i.key).sort();

test('router exposes the fifteen documented endpoints (guards the introspection itself)', () => {
    assert.equal(routerOperations().length, 15);
});

test('spec lists exactly the (method, path) pairs registered on the router', () => {
    assert.deepEqual(sorted(specOperations()), sorted(routerOperations()));
});

test('spec is OpenAPI 3 with a bearerAuth scheme and only the localhost server', () => {
    const spec = loadSpec();
    assert.match(spec.openapi, /^3\.0\./);
    assert.equal(spec.components.securitySchemes.bearerAuth.scheme, 'bearer');
    assert.deepEqual(spec.servers.map((s) => s.url), ['http://localhost:3000/api']);
});

test('operations behind verifyToken require bearerAuth and public ones do not', () => {
    const ops = new Map(specOperations().map((o) => [o.key, o.op]));
    for (const { key: k, middlewares } of routerOperations()) {
        const security = ops.get(k).security;
        if (middlewares.includes('verifyToken')) {
            assert.deepEqual(security, [{ bearerAuth: [] }], `${k} must require bearerAuth`);
        } else {
            assert.deepEqual(security, [], `${k} must be public`);
        }
    }
});

// Ngoại lệ: đăng nhập đúng mật khẩu nhưng tài khoản chờ duyệt hoặc bị khóa trả 403 (không qua isAdmin).
const NON_ADMIN_403 = new Set(['POST /login']);

test('operations behind isAdmin document 403 and others do not (except login of an inactive account)', () => {
    const ops = new Map(specOperations().map((o) => [o.key, o.op]));
    for (const { key: k, middlewares } of routerOperations()) {
        const has403 = '403' in ops.get(k).responses;
        assert.equal(has403, middlewares.includes('isAdmin') || NON_ADMIN_403.has(k), `${k} 403 mismatch`);
    }
});

test('operations behind verifyToken document 401 and the rate-limited login documents 429 with Retry-After', () => {
    const ops = new Map(specOperations().map((o) => [o.key, o.op]));
    for (const { key: k, middlewares } of routerOperations()) {
        assert.equal('401' in ops.get(k).responses, middlewares.includes('verifyToken'), `${k} 401 mismatch`);
        assert.equal('429' in ops.get(k).responses, middlewares.includes('loginRateLimit') || middlewares.includes('middleware'), `${k} 429 mismatch`);
    }
    assert.ok(ops.get('POST /login').responses['429'].headers['Retry-After']);
});
