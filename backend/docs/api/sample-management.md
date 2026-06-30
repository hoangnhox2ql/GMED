# Sample Management (Quản lý Mẫu Bệnh phẩm) API

Dùng để cấu trúc thông tin về mẫu thử (Ống máu, Nước tiểu, Dịch não tuỷ) và vòng đời của một mẫu máu kể từ khi lấy từ bệnh nhân cho đến khi đưa vào máy phân tích. Yêu cầu *Authentication*.

## 1. Sample Type (Loại Ống/Mẫu)
**Path:** `/api/sample-types`

Định nghĩa chủng loại mẫu để bác sĩ lựa ống đúng dung tích, màu nắp ống.
- `GET /`: Danh sách loại mẫu (Serum, Plasma, Nước tiểu).
- `GET /:id`: Chi tiết loại mẫu.
- `POST /`: Khai báo loại mẫu mới, ấn định màu sắc và chất chống đông (EDTA/Heparin).
- `PUT /:id`: Sửa đổi cấu hình mẫu.
- `DELETE /:id`: Xoá loại.

## 2. Sample (Vòng đời và Trạng thái Ống mẫu)
**Path:** `/api/samples`

Thay vì là những API CRUD thông thường, API Mẫu thử xoay quanh vòng đời vật lý của một ống máu nghiệm ngoài đời thực:
- `GET /`: Diễn giải danh sách thống kê toàn bộ ống máu hiện tại theo status.
- `GET /device-usage-stats`: Bảng thống kê tần suất sử dụng của các loại máy/trạm trong việc phân tích ống. Rất hữu ích để cân bằng tải buồng xét nghiệm.
- `POST /record`: Ghi nhận ống máu đã được lấy (Thao tác quét mã vạch nhận ống tại phòng Lab).
- `PUT /analyze/:id`: Cập nhật trạng thái ống đưa vào máy phân tích (Đánh dấu Đang Xử Lý `PROCESSING`).
- `POST /update-appointment`: Chỉnh sửa lịch / thời gian hẹn trả kết quả đối với các ống cần thời gian ủ lâu.
- `POST /cancel`: Báo huỷ mẫu (Sử dụng trong tình huống mẫu máu bị đông, vỡ ống, hoặc không đạt tiêu chuẩn xét nghiệm và cần yêu cầu bệnh nhân lấy lại).
