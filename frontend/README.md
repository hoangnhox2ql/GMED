# LIS Frontend Application

Giao diện hệ thống LIS dành cho người dùng cuối (Bác sĩ, Kỹ thuật viên) được phát triển trên nền tảng Next.js 15 (App Router).

## Tech Stack
- **Framework Core**: Next.js 15 + React 18
- **UI Components**: PrimeReact kết hợp Material-UI (@mui/material).
- **Form & Validation**: `react-final-form` và `zod`.
- **Thiết bị & In ấn**: Tích hợp `qz-tray` và `jsbarcode`.

## Yêu cầu cài đặt (Prerequisites)
1. **Node.js**: Phiên bản 18.17.x hoặc 20.x trở lên.
2. **QZ Tray Client**: Dịch vụ nền yêu cầu cài đặt QZ Tray Client (2.x) trên máy trạm để hỗ trợ in ấn ngoại vi qua cổng USB tĩnh.

## Hướng dẫn Khởi động (Getting Started)

**1. Clone và cài đặt thư viện:**
```bash
cd frontend
npm install
```

**2. Thiết lập Môi trường (.env):**
```bash
cp .env.example .env
```
Cấu hình các tham số môi trường:
- `NEXT_PUBLIC_API_BASE_URL`: Địa chỉ API Backend (VD: `http://localhost:8080/api`).
- `NEXT_PUBLIC_DEBUG`: Đặt `true` để kích hoạt log console trong quá trình phát triển.

**3. Khởi chạy Server (Development):**
```bash
npm run dev
```
Trang web sẽ khả dụng tại `http://localhost:3000`.

## Các tập lệnh NPM (Scripts)
- `npm run build`: Biên dịch thư mục sản phẩm cho Production.
- `npm run start`: Khởi động ứng dụng Production dựa trên bản build.
- `npm run format`: Xử lý định dạng mã nguồn trong `app`, `layout`, `types` bằng Prettier.
- `npm run analyze`: Phân tích dung lượng Webpack bundle (`cross-env ANALYZE=true`).

## Tài liệu Kỹ thuật
Vui lòng tham khảo thư mục `docs/` để xem thêm đặc tả hệ thống:
1. **[Kiến trúc Next.js (ARCHITECTURE.md)](./docs/ARCHITECTURE.md)**: Phân tích cơ chế Client-Side Rendering, cấu trúc thư mục, luồng API.
2. **[Tích hợp Thiết bị (INTEGRATIONS.md)](./docs/INTEGRATIONS.md)**: Cấu hình `qz-tray` và xử lý in ấn nhãn mã vạch.
3. **[Hệ thống UI (UI_COMPONENTS.md)](./docs/UI_COMPONENTS.md)**: Thiết kế Abstraction Components, RBAC, và Form Validation.
