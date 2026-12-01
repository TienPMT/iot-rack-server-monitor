const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { resolveFrontendPaths } = require('../utils/frontendDir');

const root = path.resolve(os.tmpdir(), 'repo');

test('resolveFrontendPaths defaults to Frontend when env is empty', () => {
    const r = resolveFrontendPaths({}, root);

    assert.equal(r.frontendDir, path.join(root, 'Frontend'));
    assert.equal(r.configDir, path.join(root, 'Frontend'));
});

test('resolveFrontendPaths resolves relative FRONTEND_DIR against repo root', () => {
    const r = resolveFrontendPaths({ FRONTEND_DIR: 'frontend-react/dist' }, root);

    assert.equal(r.frontendDir, path.join(root, 'frontend-react', 'dist'));
    assert.equal(r.configDir, path.join(root, 'Frontend'));
});

test('resolveFrontendPaths keeps absolute paths', () => {
    const abs = path.resolve(os.tmpdir(), 'some-dist');
    const r = resolveFrontendPaths({ FRONTEND_DIR: abs, FRONTEND_CONFIG_DIR: abs }, root);

    assert.equal(r.frontendDir, abs);
    assert.equal(r.configDir, abs);
});

test('resolveFrontendPaths falls back to default for blank value', () => {
    const r = resolveFrontendPaths({ FRONTEND_DIR: '   ', FRONTEND_CONFIG_DIR: '' }, root);

    assert.equal(r.frontendDir, path.join(root, 'Frontend'));
    assert.equal(r.configDir, path.join(root, 'Frontend'));
});

// Tích hợp: app.js đọc env lúc require nên phải đặt env trước khi nạp app
const dirA = fs.mkdtempSync(path.join(os.tmpdir(), 'fe-a-'));
const dirB = fs.mkdtempSync(path.join(os.tmpdir(), 'fe-b-'));
fs.writeFileSync(path.join(dirA, 'index.html'), '<p>react-build</p>');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://127.0.0.1:1/unused',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p',
    FRONTEND_DIR: dirA,
    FRONTEND_CONFIG_DIR: dirB
});
const app = require('../app');

const rm = (p) => fs.rmSync(p, { force: true });

// Mở server tạm, gọi GET path, trả { status, body }
const get = async (t, urlPath) => {
    const server = app.listen(0);
    t.after(() => server.close());
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}${urlPath}`);
    return { status: res.status, body: await res.text() };
};

test.after(() => {
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
});

test('GET / serves index.html from FRONTEND_DIR', async (t) => {
    const res = await get(t, '/');

    assert.equal(res.status, 200);
    assert.match(res.body, /react-build/);
});

test('config.js falls back to FRONTEND_CONFIG_DIR', async (t) => {
    rm(path.join(dirA, 'config.js'));
    fs.writeFileSync(path.join(dirB, 'config.js'), 'window.RACK_CONFIG={fallback:1}');

    const res = await get(t, '/config.js');

    assert.equal(res.status, 200);
    assert.match(res.body, /fallback/);
});

test('config.js in FRONTEND_DIR wins', async (t) => {
    fs.writeFileSync(path.join(dirB, 'config.js'), 'window.RACK_CONFIG={fallback:1}');
    fs.writeFileSync(path.join(dirA, 'config.js'), 'window.RACK_CONFIG={own:1}');

    const res = await get(t, '/config.js');

    assert.equal(res.status, 200);
    assert.match(res.body, /own/);
});

test('config.js missing everywhere gives 404', async (t) => {
    rm(path.join(dirA, 'config.js'));
    rm(path.join(dirB, 'config.js'));

    const res = await get(t, '/config.js');

    assert.equal(res.status, 404);
});

test('fallback serves only config.js', async (t) => {
    fs.writeFileSync(path.join(dirB, 'secret.txt'), 'top-secret');

    const res = await get(t, '/secret.txt');

    assert.equal(res.status, 404);
});
