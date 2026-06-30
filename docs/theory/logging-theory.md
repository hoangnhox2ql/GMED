# Thiết Kế Hệ Thống Logging

## Giới Thiệu

Logging là một khía cạnh quan trọng trong phát triển phần mềm và vận hành hệ thống. Trong khi việc kiểm tra log trong quá trình debug đã quen thuộc với các lập trình viên, logging càng trở nên quan trọng hơn trong các hệ thống production vì nó giúp:

- Điều tra và phát hiện lỗi ảnh hưởng đến người dùng cuối
- Giám sát sức khỏe hệ thống và phát hiện bất thường trước khi chúng ảnh hưởng đến hoạt động
- Theo dõi hành vi người dùng và hiệu suất hệ thống
- Duy trì lịch sử kiểm toán và bảo mật

Tài liệu này trình bày các phương pháp hay nhất và hướng dẫn triển khai để xây dựng một hệ thống logging hiệu quả.

## Chính Sách Logging

Trước khi triển khai hệ thống logging, hãy xem xét các câu hỏi chính sau:

1. **Why**: Mục đích của log là gì?
2. **Who**: Hệ thống hoặc module nào tạo ra log (API, APP, v.v.)?
3. **When**: Khi nào nên tạo log?
4. **Where**: Log nên được gửi đến đâu (Slack, BigQuery, v.v.)?
5. **What**: Thông tin gì nên được ghi log?
6. **How**: Log nên được định dạng và truyền tải như thế nào?

## Cấp Độ Log

Log nên được phân loại theo mức độ nghiêm trọng:

| Cấp độ | Mô tả | Cách xử lý | Ví dụ |
|--------|--------|------------|--------|
| FATAL | Vấn đề chặn hệ thống | Yêu cầu sửa ngay lập tức | Lỗi kết nối database |
| ERROR | Lỗi thực thi không mong muốn | Sửa trong quá trình vận hành | Lỗi gửi email |
| WARN | Vấn đề không phải lỗi (input không mong muốn/thực thi) | Cải tiến định kỳ | Xóa dữ liệu theo lịch |
| INFO | Thông báo bắt đầu/kết thúc giao dịch | Không cần xử lý | Nội dung request/response |
| DEBUG | Chi tiết hoạt động hệ thống | Không dùng trong production | Trạng thái hàm nội bộ |
| TRACE | Thông tin debug chi tiết | Không dùng trong production | - |

## Các Loại Log

### System Logs

- **Why**: Debug lỗi hệ thống
- **Who**: Hệ thống tự tạo
- **When**: Khi xảy ra lỗi
- **Where**:
  - FATAL/ERROR: Kênh thông báo cho dev
  - WARN/INFO: Hệ thống nội bộ hoặc công cụ quản lý log
  - DEBUG/TRACE: Console log trong môi trường staging
- **What**:
  - FATAL/ERROR: Stack trace
  - Khác: Nội dung thông báo liên quan
- **How**:
  - FATAL/ERROR: Thông báo đẩy (Slack, SMS)
  - Khác: Log dạng kéo

### Access Logs

- **Why**: Giám sát luồng request/response
- **Who**: Hệ thống hoặc infrastructure
- **When**: Tại thời điểm truy cập
- **Where**: Log cấp độ INFO dạng kéo
- **What**: Chi tiết truy cập (ai, cách thức, thời điểm)
- **How**: Thay đổi theo mục tiêu và đối tượng

### Action Logs

- **Why**: Phân tích hành vi người dùng để cải thiện dịch vụ
- **Who**: Hệ thống hoặc công cụ bên ngoài
- **When**: Khi có hành động
- **Where**: Công cụ phân tích (BigQuery, BI)
- **What**: Thay đổi theo mục tiêu
- **How**: Thay đổi theo mục tiêu và đối tượng

### Auth Logs

- **Why**: Theo dõi xác thực người dùng
- **Who**: Hệ thống
- **When**: Trong quá trình xác thực
- **Where**: Log cấp độ INFO dạng kéo
- **What**: Chi tiết xác thực
- **How**: Thay đổi theo phương thức xác thực

## Ví Dụ Triển Khai

### Cấu Trúc Class Logger

```typescript
class Logger {
  public default: log4js.Logger;
  public system: log4js.Logger;
  public api: log4js.Logger;
  public access_req: log4js.Logger;
  public access_res: log4js.Logger;
  public sql: log4js.Logger;
  public auth: log4js.Logger;

  public fatal: log4js.Logger;
  public error: log4js.Logger;
  public warn: log4js.Logger;
  public info: log4js.Logger;
  public debug: log4js.Logger;
  public trace: log4js.Logger;

  constructor() {
    log4js.configure(loggerConfig);
    // Khởi tạo các logger...
  }
}
```

### Logger Interceptor

```typescript
export class LoggerInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler<any>): Observable<any> {
    const request = context.switchToHttp().getRequest();
    requestLogger(request);

    const response = context.switchToHttp().getResponse();

    return next.handle().pipe(
      map((data) => {
        responseLogger({ requestId: request._id, response, data });
      }),
      tap(null, (exception: HttpException | Error) => {
        responseErrorLogger({ requestId: request._id, exception });
      })
    );
  }
}
```

### Định Dạng Log

```typescript
const requestLogger = (request: Request) => {
  const { ip, originalUrl, method, params, query, body, headers } = request;
  const logTemplate = '%s %s %s %s %s';
  const now = dayjs().format('YYYY-MM-DD HH:mm:ss.SSS');

  const logContent = util.formatWithOptions(
    { colors: true },
    logTemplate,
    now,
    ip,
    method,
    originalUrl,
    JSON.stringify({
      method,
      url: originalUrl,
      userAgent: headers['user-agent'],
      body: _maskFields(body, [MaskField.Email, MaskField.Password]),
      params,
      query,
    })
  );

  logger.access_req.info(logContent);
};
```

## Phương Pháp Hay Nhất

1. Luôn che giấu thông tin nhạy cảm (mật khẩu, email)
2. Sử dụng cấp độ log phù hợp
3. Bao gồm ngữ cảnh liên quan trong thông điệp log
4. Triển khai xử lý lỗi đúng cách
5. Xem xét chính sách luân chuyển và lưu trữ log
6. Giám sát khối lượng log và tác động đến hiệu suất
