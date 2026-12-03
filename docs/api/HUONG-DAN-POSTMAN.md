# Hướng dẫn Postman cho Nam

Mục tiêu: dựng bộ test API từ `docs/api/openapi.json` rồi export thành `docs/api/rack-monitor.postman_collection.json`.

## 1. Import và biến

1. Chạy backend cục bộ (`npm start`, cần `.env` và MongoDB, xem README).
2. Postman > Import > chọn `docs/api/openapi.json`. Postman tạo collection có đủ 9 request.
3. Tạo Environment có hai biến: `baseUrl` = `http://localhost:3000/api` và `token` (để trống).
4. Trong collection, đổi URL các request thành `{{baseUrl}}/...`. Ở tab Authorization của collection chọn Bearer Token, giá trị `{{token}}`.
5. Tạo sẵn hai tài khoản thử nghiệm: một user (đăng ký qua `POST /register`) và một admin (tạo bằng `Backend/scripts/createAdmin.js`, xem README). Lưu tên và mật khẩu vào biến Environment kiểu `secret` (`userName`, `userPass`, `adminName`, `adminPass`), không viết thẳng vào request.
   Từ bản đăng ký chờ duyệt (03/12), tài khoản đăng ký qua `POST /register` chưa đăng nhập được: admin phải duyệt ở mục "Quản lý người dùng" trên dashboard (hoặc gọi `PATCH /api/users/:id` với `{"status":"active"}`), hoặc admin tạo luôn bằng `POST /api/users`.

## 2. Test script

Request `POST /login` (tài khoản admin), tab Tests, lưu token cho các request sau:

```js
pm.test("login OK", () => {
    pm.response.to.have.status(200);
    const body = pm.response.json();
    pm.expect(body.token).to.be.a("string");
    pm.environment.set("token", body.token);
});
```

Các test còn lại, mỗi test một request:

| Test | Cách làm | Kỳ vọng |
|---|---|---|
| Login sai 6 lần | Gửi `POST /login` với mật khẩu sai 6 lần liên tiếp (Collection Runner, iterations = 6, cùng username) | 5 lần đầu 400, lần thứ 6 trả 429 và có header `Retry-After` |
| User gọi PUT /rules | Đăng nhập bằng tài khoản user để lấy token, gọi `PUT /rules` body `{"mode":"auto"}` | 403 |
| Không token | `GET /history` với Authorization = No Auth | 401 |
| Body luật sai | Token admin, `PUT /rules` body `{"fan_temp_threshold":60,"critical_temp_threshold":50}` | 400, `errors` có nội dung |
| Điều khiển lúc auto | Token admin, đặt mode auto bằng `PUT /rules`, rồi `POST /control` body `{"fan":"ON","alarm":"OFF"}` | 409 |
| History 24h | Token bất kỳ, `GET /history?range=24h` | 200 và `pm.expect(pm.response.json().length).to.be.at.most(500)` |

Lưu ý: bộ đếm đăng nhập sai tính theo cặp IP và username nên dùng một username riêng cho test 429 (ví dụ `khong-ton-tai`), tránh khoá tài khoản admin đang dùng. Muốn chạy lại thì khởi động lại backend hoặc chờ 15 phút.

## 3. Export và commit

1. Collection > Export > Collection v2.1, lưu thành `docs/api/rack-monitor.postman_collection.json`.
2. Mở file bằng trình soạn thảo, tìm tên tài khoản và mật khẩu thật, token JWT hoặc giá trị biến đã điền. Nếu có thì xoá, chỉ để `{{biến}}` hoặc placeholder.
3. Tạo nhánh riêng của Nam (ví dụ `docs/postman-nam`), `git add docs/api/rack-monitor.postman_collection.json`, commit, không push thẳng lên nhánh chính.

Không bao giờ commit mật khẩu, token hay file Environment đã điền giá trị thật.
