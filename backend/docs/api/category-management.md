# Category Management (Quản lý Danh mục Xét nghiệm) API

Phân hệ quản lý cấu hình các bài kiểm tra, thông số hóa học, sinh học và cách hiển thị trên báo cáo. 
Tất cả các Endpoint thuộc phân hệ này đều có khả năng thực hiện đủ các bước CRUD cơ bản cho phép Admin và Kỹ thuật viên (Tech) thay đổi linh hoạt. Yêu cầu *Authentication*.

## 1. Test Catalogue (Danh mục Nhóm xét nghiệm)
**Path:** `/api/test-catalogues`

Nhóm các bài xét nghiệm (Ví dụ: "Huyết học", "Sinh hoá", "Miễn dịch").
- `GET /`: Lấy toàn bộ phân nhóm test, phục vụ hiển thị Menu.
- `GET /:id`: Lấy chi tiết thông tin một nhóm cụ thể.
- `POST /`: Tạo mới danh mục gốc.
- `PUT /:id`: Thay đổi tên nhóm, mô tả, thứ tự sắp xếp nhóm.
- `DELETE /:id`: Xoá danh mục. (Lưu ý, nếu danh mục này đang chứa các bài test bên trong, API sẽ báo mã lỗi 400 Không được xoá).

## 2. Test List (Danh sách Bài Xét nghiệm)
**Path:** `/api/test-lists`

Các xét nghiệm cụ thể (Ví dụ: "Công thức máu 24 chỉ số", "Đường huyết", "SARS-CoV-2 PCR").
- `GET /`: Lấy danh sách các loại hình xét nghiệm, có thể lọc theo `catalogueId`.
- `GET /:id`: Lấy chi tiết bài test.
- `POST /`: Khai báo bài xét nghiệm mới (Cấu hình giá tiền, nhóm test, barcode tiền tố).
- `PUT /:id`: Sửa thông tin.
- `DELETE /:id`: Xoá bỏ khỏi danh sách (Soft-delete nếu đã từng lên phiếu khám bệnh).

## 3. Test Index (Chỉ số chi tiết)
**Path:** `/api/test-indices`

Đây là hạt nhân nhỏ tính toán nhỏ nhất (Ví dụ trong bài test "Công thức máu" sẽ có "Hồng cầu (RBC)", "Tiểu cầu (PLT)").
- `GET /`: Lấy các chỉ số, parameter nhỏ.
- `GET /:id`: Đọc chỉ số và các cấu hình cảnh báo bình thường/bất thường (Normal ranges by Age/Gender).Tính chỉ số đo lường.
- `POST /`: Tạo chỉ số mới, cấu hình kiểu Output Type (Số, Chọn List, Chữ).
- `PUT /:id`: Map chỉ số này vào `Test List` tương ứng.
- `DELETE /:id`: Xoá chỉ số.
