# System Management (Hệ thống điều hành) API

Nơi xử lý cấu hình siêu dữ liệu, quản lý Log, Dân số người dùng và đặc biệt là File Báo cáo (Template System).

*Lưu ý: Mọi endpoints dưới đây đều yêu cầu Authentication JWT*

## 1. Access History (Lịch sử Truy Cập & Thao tác)
**Path:** `/api/access-history`

Sử dụng bởi Admin để Audit log những thay đổi do Users gây ra (Ai đã nhấn Xóa phiếu, Sửa số liệu vào lúc mấy giờ).
- `GET /`: Lấy danh sách lịch sử truy xuất với từ khoá.

## 2. Hệ Thống Cấu hình Động (System Config & Templates)
**Path:** `/api/config`
Chia làm hai khối là Cấu hình Thông số và Cấu hình Biểu mẫu (Report Templates):

- `GET /` & `GET /system`: Lấy thông số hệ thống chung.
- `GET /public`: Đọc config công khai không cần JWT (Phục vụ Login Page UI).
- `POST /system`: Cập nhật cấu hình ưu tiên.
- *Template Management:*
  - `GET /report-templates` : Lấy danh sách các file biểu mẫu (PDF, DOCX) đang có trong Máy chủ `uploads/templates`.
  - `POST /report-template` : Upload Upload file Word/PDF lên làm mẫu báo cáo kết quả (body form `file`).
  - `POST /report-templates/:id/default` : Đặt một file làm mẫu mặc định cho toàn bộ Bệnh viện khi in kết quả.
  - `DELETE /report-templates/:id`: Gỡ một mẫu.

## 3. Quản lý Roles & Permissions
**Path:** `/api/roles` và `/api/permissions`

Hệ thống Role-Based Access Control (RBAC).
- `GET /api/roles`: Liệt kê các Chức vụ (Technical, Admin, Doctor,...).
- `POST /api/roles`: Tạo nhóm quyền.
- `GET /api/permissions`: Get Enums list các quyền được cứng hoá trên Backend để map với Menu Sidebar.

## 4. Quản lý Users (Nhân viên nội bộ)
**Path:** `/api/users`
Tạo và phân bổ Role cho User Account.
- `GET /` & `POST /` & `PUT /:id` : Nhóm CRUD truyền thống quản lý nhân sự.
- `GET /export-csv`: Truy xuất danh sách nhân viên ra file Excel/CSV.
- `POST /import-csv`: Đưa danh sách user tự động vào từ file CSV. Khởi tạo hàng loạt.
- `PUT /change-many-status`: Khoá/Mở khoá tài khoản nhân viên hàng loạt.
- `PUT /:id/change-status`: Đổi trạng thái Khoá/Mở khoá cho một tài khoản.
