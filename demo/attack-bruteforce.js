// THỬ NGHIỆM TẤN CÔNG 1: Dò mật khẩu (brute-force) tài khoản victim01 vào POST /api/login.
// Chạy sau khi đã khởi động demo-server.js ở terminal khác.
// Không chứa mật khẩu thật: victim01/CorrectPass123 là tài khoản giả do demo-server tạo.
const URL = process.env.TARGET || 'http://localhost:3000/api/login';
const USER = process.env.DEMO_USER || 'victim01';
const CORRECT = process.env.DEMO_PASS || 'CorrectPass123';
const guesses = ['123456', 'password', 'admin123', 'qwerty', '12345678', 'iloveyou', 'abc123', 'letmein'];

const C = { r: '\x1b[0m', red: '\x1b[31m', grn: '\x1b[32m', mag: '\x1b[35m', gray: '\x1b[90m', b: '\x1b[1m' };
const label = (s) => ({
    200: `${C.grn}200 DANG NHAP THANH CONG${C.r}`,
    400: `${C.gray}400 Sai mat khau${C.r}`,
    429: `${C.mag}429 BI CHAN (qua nhieu lan sai)${C.r}`,
}[s] || String(s));

async function login(password) {
    try {
        const res = await fetch(URL, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: USER, password }),
        });
        let msg = ''; try { msg = (await res.json()).message || ''; } catch {}
        return { s: res.status, msg };
    } catch {
        console.error(`${C.red}Khong ket noi duoc ${URL}. Da chay "node demo/demo-server.js" chua?${C.r}`);
        process.exit(1);
    }
}

(async () => {
    console.log(`\n${C.b}=== THU NGHIEM TAN CONG: DO MAT KHAU tai khoan "${USER}" ===${C.r}`);
    console.log(`${C.gray}Muc tieu: ${URL}${C.r}\n`);
    for (let i = 0; i < guesses.length; i++) {
        const r = await login(guesses[i]);
        console.log(`Lan ${i + 1}  mat khau "${guesses[i].padEnd(12)}"  ->  ${label(r.s)}`);
    }
    console.log(`\n${C.b}Thu mat khau DUNG ("${CORRECT}"):${C.r}`);
    const fin = await login(CORRECT);
    console.log(`           ->  ${label(fin.s)}  ${C.gray}${fin.msg}${C.r}`);
    console.log(`\n${C.b}=== KET LUAN ===${C.r}`);
    if (fin.s === 429) {
        console.log(`${C.grn}Backend chan IP sau 5 lan sai (ma 429); mat khau dung cung bi tu choi -> chong do mat khau.${C.r}\n`);
    } else {
        console.log(`${C.red}Khong bi chan. Kiem tra lai middleware loginRateLimit.${C.r}\n`);
    }
})();
