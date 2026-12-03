# Demo thử nghiệm tấn công (bảo mật)

Thư mục này chứa các script tự tấn công hệ thống để **kiểm chứng các biện pháp bảo mật** đã
triển khai ở Backend. Tất cả chạy trên **máy cục bộ**, không đụng tới hệ thống thật và không
chứa mật khẩu thật (chỉ dùng tài khoản giả do `demo-server.js` tạo).

Hai thử nghiệm:

1. `attack-bruteforce.js` — dò mật khẩu đăng nhập (kiểm chứng giới hạn đăng nhập sai).
2. `attack-authz.js` — leo thang đặc quyền và vượt kiểm soát truy cập (kiểm chứng JWT + phân quyền).

## Yêu cầu

- Node.js >= 20.19.
- Một bản MongoDB chạy trong bộ nhớ cho demo (không cần cài MongoDB thật):

```bash
npm install
npm install mongodb-memory-server --no-save
```

> `--no-save` để không thêm vào `package.json` của dự án; thư viện này chỉ phục vụ demo.

## Cách chạy

Mở **hai** cửa sổ terminal tại thư mục gốc dự án.

**Terminal 1** — khởi động Backend demo (dùng đúng mã nguồn trong `Backend/`, cơ sở dữ liệu trong
bộ nhớ, MQTT giả, tự tạo tài khoản giả):

```bash
node demo/demo-server.js
```

**Terminal 2** — chạy từng thử nghiệm tấn công:

```bash
node demo/attack-bruteforce.js
```

```bash
node demo/attack-authz.js
```

Muốn chạy lại từ đầu (reset bộ đếm chặn đăng nhập): ở Terminal 1 nhấn `Ctrl + C` rồi chạy lại.

## Kết quả mong đợi

### attack-bruteforce.js
Dò liên tiếp nhiều mật khẩu sai cho tài khoản `victim01`:

- 5 lần đầu: `400` (sai mật khẩu).
- Từ lần thứ 6: `429` (bị chặn).
- Thử mật khẩu đúng sau đó: vẫn `429` — không đăng nhập được trong thời gian bị khóa.

Kết luận: middleware `Backend/middlewares/loginRateLimit.js` chặn dò mật khẩu sau 5 lần sai
trong 15 phút theo cặp IP + tên đăng nhập.

### attack-authz.js
| Bước | Hành vi tấn công | Kết quả |
|---|---|---|
| 1 | Đăng ký kèm `role: admin` | Tài khoản tạo ra có quyền `user` và ở trạng thái chờ duyệt: đăng nhập bị chặn `403` cho tới khi admin duyệt |
| 2 | `GET /history` không có token | `401` |
| 3 | `GET /history` với token giả | `401` |
| 4 | Tài khoản `user` gọi `PUT /rules` | `403` |
| 5 | Tài khoản `admin` gọi `PUT /rules` | `200` |

Kết luận: đăng ký luôn bị ép quyền `user` và phải chờ admin duyệt; API được bảo vệ bằng `verifyToken` (JWT) và
`isAdmin`, xem `Backend/middlewares/authMiddleware.js` và `Backend/routes/api.js`.

## Mã trả về

| Mã | Ý nghĩa |
|----|---------|
| 200 / 201 | Thành công |
| 400 | Yêu cầu sai (ví dụ sai mật khẩu) |
| 401 | Chưa xác thực (thiếu hoặc sai token) |
| 403 | Không đủ quyền (cần admin) |
| 429 | Bị chặn do thử quá nhiều lần |

## Lưu ý an toàn

- Chỉ chạy trên máy cục bộ của nhóm. Mọi tài khoản ở đây là tài khoản giả.
- Các script **không** chứa mật khẩu thật, địa chỉ broker hay chuỗi kết nối cơ sở dữ liệu.
