const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { createLoginRateLimiter } = require('../middlewares/loginRateLimit');
const { validateRegistration } = require('../utils/credentialValidator');

const MINUTE = 60 * 1000;

// Gọi middleware với req/res giả; trả về { status } (429 nếu bị chặn, ngược lại status do handler đặt)
const attempt = (limiter, { username = 'alice', ip = '1.1.1.1', status = 400 } = {}) => {
    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    res.set = (k, v) => { res.headers[k] = v; };
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = () => { res.emit('finish'); return res; };
    const req = { ip, body: { username } };
    limiter(req, res, () => res.status(status).json({}));
    return res;
};

const makeClock = () => {
    const clock = { time: 1_000_000, now: () => clock.time };
    return clock;
};

test('blocks with 429 after 5 failed logins for same ip and username', () => {
    const clock = makeClock();
    const limiter = createLoginRateLimiter({ now: clock.now });

    for (let i = 0; i < 5; i++) assert.equal(attempt(limiter).statusCode, 400);
    const blocked = attempt(limiter);

    assert.equal(blocked.statusCode, 429);
    assert.ok(Number(blocked.headers['Retry-After']) > 0);
});

test('does not block a different username or ip', () => {
    const limiter = createLoginRateLimiter({ now: makeClock().now });
    for (let i = 0; i < 5; i++) attempt(limiter);

    assert.equal(attempt(limiter, { username: 'bob' }).statusCode, 400);
    assert.equal(attempt(limiter, { ip: '2.2.2.2' }).statusCode, 400);
});

test('allows login again after the 15 minute window passes', () => {
    const clock = makeClock();
    const limiter = createLoginRateLimiter({ now: clock.now });
    for (let i = 0; i < 5; i++) attempt(limiter);

    clock.time += 15 * MINUTE + 1;

    assert.equal(attempt(limiter).statusCode, 400);
});

test('stays blocked just before the window ends', () => {
    const clock = makeClock();
    const limiter = createLoginRateLimiter({ now: clock.now });
    for (let i = 0; i < 5; i++) attempt(limiter);

    clock.time += 15 * MINUTE - 1000;

    assert.equal(attempt(limiter).statusCode, 429);
});

test('successful login resets the failure counter', () => {
    const limiter = createLoginRateLimiter({ now: makeClock().now });
    for (let i = 0; i < 4; i++) attempt(limiter);
    attempt(limiter, { status: 200 });

    for (let i = 0; i < 5; i++) assert.equal(attempt(limiter).statusCode, 400);
    assert.equal(attempt(limiter).statusCode, 429);
});

test('validateRegistration rejects short username, long username and short password', () => {
    assert.ok(validateRegistration({ username: 'ab', password: 'password1' }));
    assert.ok(validateRegistration({ username: 'a'.repeat(33), password: 'password1' }));
    assert.ok(validateRegistration({ username: 'abc', password: '1234567' }));
    assert.ok(validateRegistration({ username: { $ne: null }, password: 'password1' }));
    assert.ok(validateRegistration({}));
});

test('validateRegistration accepts boundary values', () => {
    assert.equal(validateRegistration({ username: 'abc', password: '12345678' }), null);
    assert.equal(validateRegistration({ username: 'a'.repeat(32), password: 'password1' }), null);
});
