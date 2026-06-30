# Triển Khai Logger

## Tổng Quan

Hệ thống logger được xây dựng sử dụng Winston và Morgan, cung cấp một hệ thống ghi log mạnh mẽ cho ứng dụng. Hệ thống hỗ trợ nhiều cấp độ log, luân chuyển file theo ngày, và các định dạng log khác nhau cho môi trường development và production.

## Cấu Trúc Thư Mục

```
/logs
  /YYYY/MM/DD/
    - error.log: Log cấp độ lỗi
    - combined.log: Tất cả các log
    - database.log: Log liên quan đến database
    - access.log: Log truy cập HTTP
  - exceptions.log: Các exception chưa được xử lý
  - rejections.log: Các rejection chưa được xử lý
```

## Cấu Hình

### Biến Môi Trường

- `NODE_ENV`: Loại môi trường ('development' | 'production', mặc định: 'development')
- `LOG_DIR`: Thư mục chứa file log (mặc định: 'logs')

### Định Dạng Log

#### Định Dạng Console (Development)

```typescript
const consoleFormat = printf(({ level, message, timestamp, stack, ...metadata }) => {
    const metaStr = Object.keys(metadata).length ? `\nMetadata: ${JSON.stringify(metadata, null, 2)}` : '';
    return `${timestamp} [${level.toUpperCase()}]: ${stack || message}${metaStr}`;
});
```

#### Định Dạng File (Production)

```typescript
const fileFormat = printf(({ level, message, timestamp, ...metadata }) => {
    return JSON.stringify({
        timestamp,
        level: level.toUpperCase(),
        message,
        ...metadata
    });
});
```

## Transports

### Transport Log Lỗi

```typescript
const fileTransport = new DailyRotateFile({
    dirname: path.join(logDir, '%DATE%'),
    filename: 'error.log',
    datePattern: 'YYYY/MM/DD',
    zippedArchive: true,
    maxSize: '20m',
    maxFiles: '14d',
    level: 'error',
    createSymlink: true,
    symlinkName: path.join(logDir, 'current-error.log')
});
```

### Transport Log Tổng Hợp

```typescript
const combinedFileTransport = new DailyRotateFile({
    dirname: path.join(logDir, '%DATE%'),
    filename: 'combined.log',
    datePattern: 'YYYY/MM/DD',
    zippedArchive: true,
    maxSize: '20m',
    maxFiles: '14d',
    createSymlink: true,
    symlinkName: path.join(logDir, 'current-combined.log')
});
```

### Transport Log Database

```typescript
const databaseFileTransport = new DailyRotateFile({
    dirname: path.join(logDir, '%DATE%'),
    filename: 'database.log',
    datePattern: 'YYYY/MM/DD',
    zippedArchive: true,
    maxSize: '20m',
    maxFiles: '14d',
    createSymlink: true,
    symlinkName: path.join(logDir, 'current-database.log')
});
```

## Các Phương Thức Hỗ Trợ

### Ghi Log Lỗi

```typescript
export const logError = (message: string, error?: any, metadata?: any) => {
    logger.error({
        message,
        error: error?.message || error,
        stack: error?.stack,
        ...metadata
    });
};
```

### Ghi Log Cảnh Báo

```typescript
export const logWarning = (message: string, metadata?: any) => {
    logger.warn({
        message,
        ...metadata
    });
};
```

### Ghi Log Thông Tin

```typescript
export const logInfo = (message: string, metadata?: any) => {
    logger.info({
        message,
        ...metadata
    });
};
```

### Ghi Log Truy Cập

```typescript
export const logAccess = (req: any, message: string) => {
    logger.info({
        type: 'ACCESS',
        method: req.method,
        url: req.originalUrl,
        message,
        ip: req.ip,
        userAgent: req.get('user-agent')
    });
};
```

### Ghi Log Database

```typescript
export const logDatabase = (message: string, data?: any) => {
    logger.info({
        type: 'DATABASE',
        message,
        data
    });
};

export const logDatabaseError = (message: string, error: any) => {
    logger.error({
        type: 'DATABASE',
        message,
        error: error?.message || error,
        stack: error?.stack
    });
};

export const logDatabaseQuery = (query: string, params?: any, duration?: number) => {
    logger.debug({
        type: 'DATABASE_QUERY',
        query,
        params,
        duration: duration ? `${duration}ms` : undefined
    });
};
```

## Cấu Hình Access Logger

### Định Dạng IP

```typescript
const getIPFormat = () => (nodeEnv === "production" ? ":remote-addr - " : "");
```

### Stream Log Truy Cập

```typescript
const accessLogStream = createStream('access.log', {
    interval: "1d", // Luân chuyển log theo ngày
    path: todayLogDir,
});
```

### Định Dạng Log Truy Cập

```typescript
const logFormat = `${getIPFormat()} :method :url :status :response-time ms - :res[content-length] :user-agent :error`;
```

## Ví Dụ Sử Dụng

### Ghi Log Cơ Bản

```typescript
// Ghi log lỗi
logger.error('Thông báo lỗi', error);

// Ghi log cảnh báo
logger.warn('Thông báo cảnh báo');

// Ghi log thông tin
logger.info('Thông báo thông tin');

// Ghi log debug
logger.debug('Thông báo debug');
```

### Sử Dụng Các Phương Thức Hỗ Trợ

```typescript
// Ghi log lỗi với ngữ cảnh
logError('Đã xảy ra lỗi', error, { context: 'user-service' });

// Ghi log cảnh báo với metadata
logWarning('Thông báo cảnh báo', { userId: 123 });

// Ghi log thông tin với chi tiết hành động
logInfo('Thông báo thông tin', { action: 'login' });

// Ghi log truy cập
logAccess(req, 'Người dùng đã đăng nhập');

// Ghi log database
logDatabase('Đã thực thi truy vấn', { query: 'SELECT * FROM users' });
logDatabaseError('Truy vấn thất bại', error);
logDatabaseQuery('SELECT * FROM users', { id: 1 }, 150);
```

## Tính Năng

### Luân Chuyển Log

- Luân chuyển file log theo ngày
- Kích thước file tối đa: 20MB
- Thời gian lưu trữ: 14 ngày
- Tự động nén các log cũ

### Hành Vi Theo Môi Trường

- Development:
  - Định dạng console có màu
  - Định dạng dễ đọc
  - Stack trace cho lỗi
- Production:
  - Định dạng JSON
  - Ghi log địa chỉ IP
  - Ghi log user agent
  - Ghi log thời gian request/response

### Bảo Mật

- Tự động che giấu dữ liệu nhạy cảm
- Lưu trữ file log an toàn
- Kiểm soát truy cập file log
- Mã hóa file log (nếu được cấu hình)

## Bảo Trì

### Dọn Dẹp Log

- Tự động dọn dẹp log cũ
- Nén các log đã lưu trữ
- Quản lý symlink cho log hiện tại

### Giám Sát

- Giám sát kích thước file log
- Giám sát tỷ lệ lỗi
- Giám sát tác động đến hiệu suất
- Giám sát dung lượng lưu trữ
