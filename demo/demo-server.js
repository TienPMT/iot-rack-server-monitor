// Khởi chạy Backend để DEMO tấn công, KHÔNG đụng tới hệ thống thật.
//  - Dùng MongoDB chạy trong bộ nhớ (mongodb-memory-server) nên không cần cài MongoDB.
//  - Thay thư viện mqtt bằng bản giả nên không gửi gì tới broker thật.
//  - Nạp đúng mã nguồn trong Backend/ (app.js, các controller, middleware...).
// Mỗi lần khởi động là một cơ sở dữ liệu mới: tài khoản được tạo lại, bộ đếm chặn đăng nhập reset.
// Tài khoản dưới đây là tài khoản GIẢ, chỉ tồn tại trong bộ nhớ khi demo.
Object.assign(process.env, {
    MONGO_URI: 'mongodb://127.0.0.1:27017/demo_tancong',
    JWT_SECRET: 'demo-jwt-secret-khong-phai-khoa-that-0123456789',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'demo',
    MQTT_PASS: 'demo',
    PORT: '3000',
});

// Thay module 'mqtt' bằng client giả trước khi Backend nạp nó
const Module = require('module');
const { EventEmitter } = require('events');
const fakeClient = new EventEmitter();
fakeClient.subscribe = () => {};
fakeClient.publish = () => {};
fakeClient.end = () => {};
const origLoad = Module._load;
Module._load = function (request, ...rest) {
    if (request === 'mqtt') {
        return { connect: () => { setImmediate(() => fakeClient.emit('connect')); return fakeClient; } };
    }
    return origLoad.call(this, request, ...rest);
};

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

(async () => {
    const mongo = await MongoMemoryServer.create({ instance: { port: 27017 } });
    await mongoose.connect(process.env.MONGO_URI);

    // Tạo sẵn 3 tài khoản giả để thử tấn công
    const User = require('../Backend/models/User');
    const hash = (p) => bcrypt.hash(p, 10);
    await User.create([
        { username: 'victim01', password: await hash('CorrectPass123'), role: 'user' },
        { username: 'admin01', password: await hash('AdminPass123'), role: 'admin' },
        { username: 'user01', password: await hash('UserPass123'), role: 'user' },
    ]);

    const app = require('../Backend/app');
    app.listen(3000, () => {
        console.log('\n==================================================');
        console.log('  BACKEND DEMO dang chay (dung ma nguon Backend/)');
        console.log('  http://localhost:3000');
        console.log('  Tai khoan GIA: victim01 / CorrectPass123 (user)');
        console.log('                 admin01  / AdminPass123   (admin)');
        console.log('                 user01   / UserPass123    (user)');
        console.log('  Mo terminal thu 2 va chay cac script tan cong trong demo/.');
        console.log('  Nhan Ctrl+C de dung.');
        console.log('==================================================\n');
    });

    const stop = async () => { await mongoose.disconnect(); await mongo.stop(); process.exit(0); };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
})().catch((e) => { console.error('Loi khoi dong demo:', e.message); process.exit(1); });
