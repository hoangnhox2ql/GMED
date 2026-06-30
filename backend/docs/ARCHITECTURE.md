# Tài liệu Kiến trúc Backend LIS (Laboratory Information System)

## Mục đích của tài liệu
Tài liệu này cung cấp cái nhìn tổng quan và chi tiết về cấu trúc, thiết kế, luồng dữ liệu và các thành phần chính của hệ thống backend LIS. Tài liệu được thiết kế giúp các nhà phát triển mới tiếp cận dự án nhanh chóng và phục vụ như một tài liệu tham khảo trong quá trình bảo trì, mở rộng hệ thống.

---

## 1. Tổng quan hệ thống (System Overview)
Backend LIS là một RESTful API server được xây dựng trên nền tảng **Node.js** sử dụng web framework **Express** kết hợp với **TypeScript**. Hệ thống sử dụng **MongoDB** làm cơ sở dữ liệu chính (thông qua Mongoose).

### Các công nghệ và thư viện chính
- **Môi trường chạy**: `Node.js`
- **Ngôn ngữ**: `TypeScript`
- **Framework**: `Express`
- **Database**: `MongoDB`, sử dụng ODM `Mongoose`
- **Xác thực**: JWT (`jsonwebtoken`), mã hóa mật khẩu (`bcryptjs`)
- **Quản lý file**: `multer`
- **Logger**: `winston` (có hỗ trợ xoay vòng file log hàng ngày với `winston-daily-rotate-file`)
- **Validation**: `zod`
- **Xuất / In báo cáo**: `docxtemplater`, `docx2pdf-converter`, `pizzip`, `@json2csv/plainjs`, `csv-parser`

### Cấu trúc dự án
Dự án được triển khai theo kiến trúc MVC định hướng theo Module (Module-driven Architecture):

```
backend/
├── src/                    # Source code chính
│   ├── config/             # Cấu hình hệ thống (DB, Logger, Môi trường, Middlewares)
│   ├── controllers/        # Các controller tính theo Feature/Route phẳng
│   ├── enums/              # Các hằng số Enum sử dụng chung
│   ├── errors/             # Custom Error classes (tự định nghĩa)
│   ├── interfaces/         # TypeScript Interfaces
│   ├── middleware/         # Cấu hình các loại middlewares
│   ├── models/             # Định nghĩa cấu trúc Schema của Mongoose
│   ├── modules/            # Các module chức năng được phân vùng lõi chặt chẽ
│   │   ├── system-management/
│   │   ├── ...
│   ├── repositories/       # Tầng Data Access
│   ├── routes/             # Cấu hình Endpoints route phẳng (Auth, HIS)
│   ├── scripts/            # Các công cụ/script trợ giúp
│   ├── services/           # Tầng Business Logic tách biệt
│   ├── shared/             # Các tài nguyên chia sẻ chung (helper classes)
│   ├── templates/          # Các mẫu template tài liệu PDF, DOCX
│   ├── types/              # Các utility Types định nghĩa
│   ├── utils/              # Các hàm hỗ trợ, tiện ích chung
│   ├── validation/         # Zod schemas để validate API body requests
│   ├── app.ts              # Wrap routers và logic xử lý Middleware / Errors
│   ├── bootstrap.ts        # Script connect Database và cấu hình
│   └── server.ts           # Entry point: HTTP Server Khởi chạy tại đây
├── package.json            # Thông tin package
├── tsconfig.json           # Cấu hình compiler Typescript
├── docs/                   # Các tài liệu mô tả kiến trúc
└── README_CONFIG.md        # File readme về cài đặt các tùy biến
```

---

## 2. Luồng dữ liệu (Data Flow)

Luồng hoạt động của một Request đến hệ thống thường tuân theo các bước sau, với mục tiêu decoupling cao độ:

**1. Request Client → Express Server (`server.ts`)**
   ↓ 
**2. System Middlewares (`app.ts` / `middleware/`)**
- Xử lý Body Parser, phân quyền Auth (`auth.middleware`) hoặc Role (`permission.middleware`). Ghi log access.
   ↓
**3. Route Matching (`routes/` hoặc bên trong `modules/`)**
- Cấu trúc thư mục ưu tiên Modules chia thành các subdomain nhỏ. Root endpoint thường được điều hướng thông qua `index.route.ts`.
   ↓
**4. Controller (`controllers/`)**
- Được wrap bằng `express-async-handler` để tránh try/catch lồng nhau.
- Tiếp nhận input, sử dụng validate (từ `zod`) để làm sạch input.
- Gọi logic từ tầng `Service`.
   ↓
**5. Service (`services/`)**
- Tầng Business Logic. Tập trung hoàn toàn xử lý các quy tắc nghiệp vụ.
   ↓
**6. Repository & Database Access (`repositories/` và `models/`)**
- Repository lấy dữ liệu hoặc ghi dữ liệu thẳng vào DB. Mongoose giúp đảm bảo toàn vẹn dữ liệu lúc lưu.
   ↓
**7. Trả về Response ngược lên Controller → Client**
- Gửi lại kết quả ra định dạng JSON. Nếu giữa luồng xảy ra lỗi, middleware `errorHandlerMiddleware` sẽ tự động trả Http Status Error dựa trên `CustomError`.

---

## 3. Các thực thể (Domain Modules)

Hệ thống được chia theo các Domain cốt lõi để duy trì Single Responsibility (Trách nhiệm đơn lẻ):

- **Auth & Profiles**: Đăng nhập (`/login`), làm mới Token, đổi profile. Cấp session tương tác.
- **System Management**: 
  - *System Config*: Cấu hình toàn bộ ứng dụng (ưu tiên cấu trúc DB → ENV → Default).
  - *Access History*: Quản lý Log / Audit trail người dùng.
  - *Roles & Permissions*: Quản trị vai trò phân cấp.
- **Test Request Management (Quản lý Yêu cầu xét nghiệm)**: 
  - *Patient*: Bệnh nhân.
  - *Test Request & Result*: Chứa hồ sơ phiếu yêu cầu và chi tiết kết quả thử.
- **Thiết bị & Kết nối (Device Management + Console)**: Quản lý thiết bị LIS (`device`), thiết bị trạm con (`workstation`), và tích hợp qua giao tiếp KEY bảo mật (`key`).
- **Danh mục (Category Management)**: Cung cấp API quản lý danh sách thông số, danh mục mẫu (`test-catalogue`, `test-list`).
- **Bệnh phẩm (Sample Management)**: Ống mẫu, loại mẫu (`sample-type`, `sample`).
- **HIS Integration**: Chịu trách nhiệm đồng bộ, kết nối với phần mềm HIS (Hospital Information System) qua Rest API (`/his`).

---

## 4. Quản lý Cấu hình (Configuration)

Thứ tự ưu tiên để đọc cấu hình:
1. **Cơ sở dữ liệu (MongoDB)** (Ưu tiên cao nhất)
2. **Biến môi trường (`.env`)** (Ưu tiên trung bình)
3. **Giá trị mặc định** (Hardcoded default)

Các biến môi trường nổi bật (.env):
- `PORT`: Cổng để chạy API.
- `HIS_ENDPOINT`: URL trỏ tới hệ thống Server HIS.
- `REPORT_TEMPLATE`: Đường dẫn file template render DOCX báo cáo.

Toàn bộ quá trình Validate cài đặt ENV được chạy qua module `env.config.ts`, nếu biến môi trường thiết yếu bị thiếu, server sẽ tự động thông báo lỗi và Crash ngay trong giai đoạn khởi chạy `bootstrap.ts` để phòng ngừa rủi ro Unhandled config.

---

## 5. Security & Graceful Handling

- **Khởi động An trơn tru (Graceful Shutdown)**: Logic bắt sự kiện `SIGTERM` trong `server.ts` đóng toàn bộ mọi Database connections, hoàn thành các request dở dang trước khi `process.exit()`. Tương tự với `uncaughtException`, `unhandledRejection`. 
- **Error Middleware**: Mọi lỗi throw đều quy về `error-handler.middleware.ts`. Các HttpErrorClass như BadRequestError, AuthError (nằm trong `errors/`) được chuyển thể thành JSON.
- **Xác thực tự động (Authorization)**: Sử dụng các class dựa trên Enums `Permissions` đi kèm theo Route.

---

## 6. Các lệnh chạy cơ bản (Command Quickstart)

Cài đặt NPM modules:
```bash
npm install
```
Chạy trên môi trường lập trình (Sử dụng nodemon hot-reload):
```bash
npm run dev
```
Biên dịch dự án sang Javascript `/dist`:
```bash
npm run build
```
Khởi chạy Production (Yêu cầu build trước):
```bash
npm start
```
Thực thi kiểm thử Jest:
```bash
npm test
```
Linting Code Base TypeScript:
```bash
npm run lint
```
Chạy Seed script (Đổ dữ liệu DB mẫu, Admin roles rỗng):
```bash
npm run seed
```
