# Frontend React

Dashboard web của hệ thống giám sát tủ rack (React 18 + Vite 5 + Bootstrap 5). Backend phục vụ thư mục `dist/` khi đặt `FRONTEND_DIR=frontend-react/dist`.

## Chạy

```bash
npm install                 # trong frontend-react/
npm run dev                 # dev server, proxy /api và /config.js sang http://localhost:3000
npm test                    # Vitest (hoặc từ thư mục gốc: npm run test:react)
npm run build               # tạo dist/
```

`config.js` (địa chỉ broker, tài khoản MQTT chỉ đọc) nạp lúc chạy, không đóng gói và không commit.

Sửa gì trong `src/` thì phải build lại và commit lại `dist/` trong cùng commit (máy chủ EC2 không có bước build).

## Thư viện và giấy phép

Phiên bản lấy từ `package.json` (ghim chính xác), giấy phép lấy từ trường `license` của từng gói trong `node_modules`.

| Thư viện | Phiên bản | Giấy phép | Dùng để | Link |
|---|---|---|---|---|
| react | 18.3.1 | MIT | Thư viện giao diện | https://www.npmjs.com/package/react |
| react-dom | 18.3.1 | MIT | Render React ra DOM | https://www.npmjs.com/package/react-dom |
| react-router-dom | 6.30.6 | MIT | Điều hướng #/login, #/ | https://www.npmjs.com/package/react-router-dom |
| bootstrap | 5.3.3 | MIT | Bố cục và thành phần giao diện | https://www.npmjs.com/package/bootstrap |
| @fontsource/inter | 5.3.0 | OFL-1.1 | Phông Inter tự host (có bộ chữ tiếng Việt), không tải từ CDN | https://www.npmjs.com/package/@fontsource/inter |
| chart.js | 4.4.1 | MIT | Vẽ biểu đồ | https://www.npmjs.com/package/chart.js |
| react-chartjs-2 | 5.2.0 | MIT | Chart.js cho React | https://www.npmjs.com/package/react-chartjs-2 |
| chartjs-plugin-zoom | 2.0.1 | MIT | Zoom, kéo biểu đồ | https://www.npmjs.com/package/chartjs-plugin-zoom |
| mqtt | 5.10.1 | MIT | Nhận số đo realtime qua WSS | https://www.npmjs.com/package/mqtt |
| vite | 5.4.21 | MIT | Dev server và build | https://www.npmjs.com/package/vite |
| @vitejs/plugin-react | 4.3.4 | MIT | Plugin React cho Vite | https://www.npmjs.com/package/@vitejs/plugin-react |
| vitest | 2.1.9 | MIT | Chạy test | https://www.npmjs.com/package/vitest |
| @testing-library/react | 16.1.0 | MIT | Test component React | https://www.npmjs.com/package/@testing-library/react |
| @testing-library/dom | 10.4.0 | MIT | Truy vấn DOM trong test | https://www.npmjs.com/package/@testing-library/dom |
| @testing-library/jest-dom | 6.6.3 | MIT | Matcher cho DOM | https://www.npmjs.com/package/@testing-library/jest-dom |
| @testing-library/user-event | 14.5.2 | MIT | Giả lập thao tác người dùng | https://www.npmjs.com/package/@testing-library/user-event |
| jsdom | 25.0.1 | MIT | DOM giả cho test | https://www.npmjs.com/package/jsdom |
