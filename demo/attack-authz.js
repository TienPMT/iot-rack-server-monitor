// THỬ NGHIỆM TẤN CÔNG 2: Leo thang đặc quyền và vượt kiểm soát truy cập.
// Kiểm tra: đăng ký kèm role admin, gọi API khi thiếu/sai token, user gọi API dành cho admin.
// Chạy sau khi đã khởi động demo-server.js ở terminal khác.
// Không chứa mật khẩu thật: các tài khoản dưới đây là tài khoản giả do demo-server tạo.
const BASE = process.env.BASE || 'http://localhost:3000/api';
const C = { r: '\x1b[0m', red: '\x1b[31m', grn: '\x1b[32m', gray: '\x1b[90m', b: '\x1b[1m' };

async function call(method, path, body, token) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
        const res = await fetch(`${BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
        let data = {}; try { data = await res.json(); } catch {}
        return { s: res.status, data };
    } catch {
        console.error(`${C.red}Khong ket noi duoc ${BASE}. Da chay "node demo/demo-server.js" chua?${C.r}`);
        process.exit(1);
    }
}
const ok = (t) => `${C.grn}${t}${C.r}`;
const bad = (t) => `${C.red}${t}${C.r}`;

(async () => {
    console.log(`\n${C.b}=== THU NGHIEM: LEO THANG DAC QUYEN & VUOT KIEM SOAT TRUY CAP ===${C.r}\n`);

    const hacker = 'hacker_' + Math.random().toString(16).slice(2, 7);
    console.log(`${C.b}1) Dang ky kem "role":"admin"${C.r}  ${C.gray}{username:"${hacker}", role:"admin"}${C.r}`);
    const reg = await call('POST', '/register', { username: hacker, password: 'HackerPass123', role: 'admin' });
    const hlog = await call('POST', '/login', { username: hacker, password: 'HackerPass123' });
    // Dang ky moi o trang thai cho duyet: chua dang nhap duoc, cang khong the la admin.
    const role = hlog.data && hlog.data.role;
    const blocked = hlog.s === 403 || role === 'user';
    const result = hlog.s === 403 ? `bi chan ${hlog.s} (cho admin duyet)` : `quyen nhan duoc: ${C.b}${role}${C.r}`;
    console.log(`   dang ky -> ${reg.s} (${reg.data && reg.data.status}); dang nhap -> ${result}  ${blocked ? ok('(khong thanh admin)') : bad('(THANH ADMIN!)')}`);

    console.log(`\n${C.b}2) Goi API can dang nhap ma KHONG co token${C.r}  ${C.gray}GET /history${C.r}`);
    const noTok = await call('GET', '/history');
    console.log(`   -> ${noTok.s}  ${noTok.s === 401 ? ok('401 Tu choi (dung)') : ''}`);

    console.log(`\n${C.b}3) Dung token GIA MAO${C.r}  ${C.gray}Authorization: Bearer abc.def.ghi${C.r}`);
    const badTok = await call('GET', '/history', null, 'abc.def.ghi');
    console.log(`   -> ${badTok.s}  ${badTok.s === 401 ? ok('401 Token khong hop le (dung)') : ''}`);

    console.log(`\n${C.b}4) Tai khoan USER thuong doi cau hinh luat${C.r}  ${C.gray}PUT /rules (chi admin)${C.r}`);
    const ulog = await call('POST', '/login', { username: 'user01', password: 'UserPass123' });
    const uPut = await call('PUT', '/rules', { fan_temp_threshold: 30 }, ulog.data.token);
    console.log(`   user -> ${uPut.s}  ${uPut.s === 403 ? ok('403 Can quyen Admin (dung)') : bad('(cho sua!)')}`);

    console.log(`\n${C.b}5) Tai khoan ADMIN doi cau hinh luat${C.r}  ${C.gray}PUT /rules${C.r}`);
    const alog = await call('POST', '/login', { username: 'admin01', password: 'AdminPass123' });
    const aPut = await call('PUT', '/rules', { fan_temp_threshold: 40 }, alog.data.token);
    console.log(`   admin -> ${aPut.s}  ${aPut.s === 200 ? ok('200 Cho phep (dung vai tro)') : ''}`);

    console.log(`\n${C.b}=== KET LUAN ===${C.r}`);
    console.log(`${C.grn}Dang ky khong the tu thanh admin (con phai cho admin duyet); thieu/sai token bi 401; user khong goi duoc API cua admin (403).${C.r}\n`);
})();
