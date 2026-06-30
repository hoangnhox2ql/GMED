# Database Schema & ERD

Tài liệu cung cấp thông tin liên kết cơ sở dữ liệu MongoDB của dự án Backend LIS. Sơ đồ tập trung biểu diễn logic Object Id references và Embedded Array theo tài liệu quan hệ.

## 1. Sơ đồ Thực thể Liên kết (ERD)

```mermaid
erDiagram
    TestRequest ||--o{ User : "created_by"
    TestRequest ||--o{ TestListDoc : "has_many (Embedded)"
    TestListDoc }o--|| TestList : "references"
    TestListDoc ||--o{ Sample : "execution_on (Array)"
    
    Patient ||--o{ MedicalRecord : "owns"
    MedicalRecord ||--o{ Appointment : "schedules"
    Patient ||--o{ TestRequest : "logical link via PatientCode"
    
    Rack ||--o{ Sample : "holds"
    Sample }o--|| SampleType : "categorized_by"
    Sample }o--o{ Device : "analyzed_by"
    Sample ||--o| TestResult : "mapping via SampleCode"
    
    TestResult }o--|| User : "entered_by"

    TestCatalogue ||--o{ TestList : "groups"
    TestList }o--o{ TestIndex : "includes child parameters"
    
    Workstation ||--o{ Device : "manages"
    Device ||--o{ DeviceTestIndex : "maps_to_local_indicator"
    Workstation ||--o{ PrinterDevice : "uses_printers"
    
    User }o--|| Role : "assigned_to"
    Role ||--o{ Permission : "grants"
    
    AccessHistory }o--|| User : "audits_action"
    Key }o--|| Device : "secures_middleware_agent"
```

## 2. Đặc tả Cấu trúc Dữ liệu Collections

### Nhóm Vận hành Lâm sàng 
Bảng dữ liệu tổ chức bằng mô hình Denormalized.
- **`TestRequest`**: Chứa thông tin bệnh nhân và danh sách dịch vụ. Lược đồ mảng được nhúng thẳng kiểu `TestListDoc`.
- **`TestResult`**: Kết quả đầu vào từ ngoại vi. Link với hệ thống `TestRequest` thông qua kiểu dữ liệu tĩnh `sample_code`. Lưu giá trị hệ thống (`device_value`) và giá trị chuẩn chẩn đoán (`result_value`).
- **`Sample`**: Ống nghiệm thuộc tính độc lập liên kết loại hình `Device`, `SampleType`. Quản lý không gian trên hệ thống bảng **`Rack`**.
- **`Patient`**, **`MedicalRecord`**, **`Appointment`**: Lớp xử lý dữ liệu nhân khẩu học, hồ sơ bệnh án và lịch nhắc theo dõi bệnh nhân y tế.

### Nhóm Danh mục Dữ liệu (Master Data)
- **`TestCatalogue`** -> **`TestList`** -> **`TestIndex`**: Cây phả hệ dữ liệu xét nghiệm tương tự theo lớp Category -> Dịch vụ -> Các chỉ số kỹ thuật quy chiếu tĩnh.

### Nhóm Giao tiếp Phần cứng
- **`Workstation`**: Đại diện khu trạm phần mềm liên kết các máy.
- **`Device`**: Tham chiếu thông tin IP, Tên thiết bị phân tích cơ hữu.
- **`DeviceTestIndex`**: Collection mapping mã code tín hiệu thô từ Sensor máy xét nghiệm tới thông số chuẩn LIS.
- **`PrinterDevice`**: Chỉ định IP máy in của trạm LIS.
- **`Key`**: Quản lý API Key cho Middleware giao tiếp tự động ngoài luồng User.

### Nhóm Cấu hình Hệ thống (System Core)
- **`User`**, **`Role`**, **`Permission`**: Tổ hợp phân quyền chức vụ y tế RBAC.
- **`AccessHistory`**: Mặc định lưu trữ logs về phương thức sửa đổi dữ liệu.
- **`SystemConfig`**: Tệp tính chất Key-Value.
- **`Sequence`**: Database Collection điều hướng luồng tịnh tiến Generator cho bộ mã như `TR...`, tránh Duplicate Entry xung đột ID Asynchoronus.
