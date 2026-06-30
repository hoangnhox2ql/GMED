# Kiến trúc Frontend LIS (Architecture) 

Ứng dụng quản trị LIS được phát triển với bộ khung Next.js 15 sử dụng cấu trúc App Router, tập trung vào mô hình Client Side Rendering.

## 1. Cơ chế Render (CSR Flow)
Hệ thống quản trị hoạt động dưới dạng Single Page Application (SPA).
- Lớp `app/layout.tsx` gốc sử dụng `"use client"`.
- Việc áp dụng các thư viện như `PrimeReactProvider`, `UserProvider`, `LayoutProvider` được thực thi dưới mô hình Client-Side Rendering (CSR). Hướng tiếp cận này giúp tương thích hoàn toàn với các UI components tương tác trực tiếp tới trình duyệt mà không yêu cầu Server-side Hydration.

## 2. Mô hình Định tuyến (Routing & Middleware)
Router được chia theo Route Groups trong `app/`:
- `app/(full-page)/`: Layout độc lập (Trang Login, Error).
- `app/(main)/`: Layout chính chứa Sidebar và Topbar dành cho các tính năng hệ thống.
  
**Bảo vệ định tuyến (Route Protection):**
File `middleware.ts` xử lý vòng đời truy cập.
- Chặn các đường dẫn vào nhóm `(main)`. Nếu phát hiện thiếu `refreshToken` Cookie, Middleware sẽ trỏ hướng lập tức về màn hình `/auth/login`.

## 3. Cấu trúc Thư mục Module
Dự án tách logic khỏi Routing vật lý để tổ chức theo chức năng từng nhóm phân hệ, bố trí tại thư mục `modules/`:
- `app/`: Tập trung logic định tuyến URL.
- **`modules/`**: Lưu trữ Components, Hooks, API độc lập theo từng Business Logic Domain:
  - `admin`, `users`, `device-management` 
  - `master-data`, `test-catagolue`, `sample-type`, `test-request` 
  - `printer`
- `layout/`: Lưu trữ giao diện cố định dùng chung (SideBar, TopBar Menu...).

## 4. Quản lý State (Context)
Trạng thái toàn cục (User State) được xử lý thông qua React Context.
- **`UserProvider`** (`layout/context/usercontext.tsx`): Wrapper duy trì Context người dùng. Hệ thống con sử dụng hook để xác định thông tin phiên, danh sách phân quyền (Permissions).

## 5. UI Components
Giao diện kết hợp hai thư viện React:
- **PrimeReact**: Sử dụng cho cấu trúc lõi và xử lý DataTables.
- **Material-UI**: Kết hợp bổ sung các Component Form chuyên dụng, tích hợp với quy tắc định dạng.

## 6. Gọi API và Cơ chế Refresh Token
Giao tiếp HTTP được thống nhất thông qua instance của Axios.
- **Token Request Queue**: Tập tin `api.ts` triển khai hàng đợi khi xác thực HTTP `401 Unauthorized`. Quá trình gọi API bị lỗi Token được chuyển vào bộ nhớ đệm (`failedQueue`). Hệ thống ngăn chặn request song song qua cờ `isRefreshing`, tự động yêu cầu Refresh Token mới, nâng ngầm bộ nhớ đệm Authorization, tự kích hoạt và resolve Request Queue mà không gây gián đoạn luồng làm việc.
- Thay vì chỉ sử dụng Storage Client-side, JWT Access Token được lưu trữ tại `localStorage`, kết hợp với Refresh Token đặt ngầm vào HttpOnly Cookie để đảm bảo cấp độ bảo mật chống CSRF.

## 7. Xác thực Môi trường (Environment Validation)
Biến môi trường được hệ thống giám sát bằng `zod` (`config/env.config.ts`).
- Các hàm `validateClientEnv` và `validateServerEnv` chia quy trình giải mã tham số làm hai lớp tách biệt. Ngăn chặn triệt để tình trạng thiếu Env File hoặc cấu trúc bị sai định dạng chuẩn trước khi Build và Runtime.
