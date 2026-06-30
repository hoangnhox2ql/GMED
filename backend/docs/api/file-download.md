# File Download (Chức năng Tải Biểu mẫu & Báo cáo) API

Mọi hoạt động tải file cứng, file mẫu PDF, Docx, CSV, Excel liên quan đến việc render kết quả xét nghiệm được quy hoạch vào module này. 
Đặc biệt, Module này hỗ trợ tải không cần gắn kèm JWT Authentication để User hoặc Browser có thể mở file trực tiếp trên thẻ Tab.

**Base Path:** `/api/downloads`

| Phương thức | Endpoint | Yêu cầu Auth | Chức năng (Ý nghĩa) |
| :--- | :--- | :--- | :--- |
| `GET` | `/templates/:fileName` | Không | Streaming Byte Data tải file mẫu (ví dụ form phiếu trả kết quả trắng) theo tên `fileName`. |
| `POST` | `/templates` | Không | Inject Data động vào một mẫu (DocxTemplater) và tạo ra tệp Output phục vụ tải xuống lập tức. Body payload chứa các object cấu trúc mà File Template cần. |
