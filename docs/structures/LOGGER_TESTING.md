# Hướng Dẫn Testing Logger

## Tổng Quan

Tài liệu này mô tả cách viết và chạy test cho module logger trong hệ thống. Module logger sử dụng Jest làm framework testing và bao gồm các test cho các chức năng logging cơ bản và các helper methods.

## Cấu Trúc Test

### Mock Dependencies

```typescript
// Mock fs và path modules
jest.mock('fs');
jest.mock('path');

// Mock winston-daily-rotate-file
jest.mock('winston-daily-rotate-file', () => {
  const DailyRotateFile = jest.fn().mockImplementation(() => ({
    log: jest.fn()
  }));
  return {
    __esModule: true,
    default: DailyRotateFile
  };
});

// Mock rotating-file-stream
jest.mock('rotating-file-stream', () => ({
  createStream: jest.fn().mockReturnValue({
    write: jest.fn()
  })
}));

// Mock winston logger
jest.mock('winston', () => {
  const mFormat = {
    combine: jest.fn(),
    timestamp: jest.fn(),
    colorize: jest.fn(),
    uncolorize: jest.fn(),
    errors: jest.fn(),
    json: jest.fn(),
    printf: jest.fn(),
  };
  const mTransports = {
    Console: jest.fn(),
    File: jest.fn().mockImplementation(() => ({
      log: jest.fn()
    })),
  };
  const mLogger = {
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
  };
  return {
    format: mFormat,
    transports: mTransports,
    createLogger: jest.fn(() => mLogger),
  };
});
```

## Các Test Case

### 1. Basic Logging Tests

```typescript
describe('Basic Logging', () => {
  it('should log error messages', () => {
    const error = new Error('Test error');
    logger.error('Test error message', error);
    expect(logger.error).toHaveBeenCalledWith('Test error message', error);
  });

  it('should log warning messages', () => {
    logger.warn('Test warning message');
    expect(logger.warn).toHaveBeenCalledWith('Test warning message');
  });

  it('should log info messages', () => {
    logger.info('Test info message');
    expect(logger.info).toHaveBeenCalledWith('Test info message');
  });

  it('should log debug messages', () => {
    logger.debug('Test debug message');
    expect(logger.debug).toHaveBeenCalledWith('Test debug message');
  });
});
```

### 2. Helper Methods Tests

```typescript
describe('Helper Methods', () => {
  it('should log errors with metadata', () => {
    const error = new Error('Test error');
    const metadata = { userId: 123, action: 'test' };
    logError('Error occurred', error, metadata);
    expect(logger.error).toHaveBeenCalledWith({
      message: 'Error occurred',
      error: error.message,
      stack: error.stack,
      ...metadata
    });
  });

  it('should log warnings with metadata', () => {
    const metadata = { userId: 123, action: 'test' };
    logWarning('Warning message', metadata);
    expect(logger.warn).toHaveBeenCalledWith({
      message: 'Warning message',
      ...metadata
    });
  });

  it('should log info with metadata', () => {
    const metadata = { userId: 123, action: 'test' };
    logInfo('Info message', metadata);
    expect(logger.info).toHaveBeenCalledWith({
      message: 'Info message',
      ...metadata
    });
  });
});
```

### 3. Access Logging Tests

```typescript
it('should log access information', () => {
  const mockReq = {
    method: 'GET',
    originalUrl: '/api/test',
    ip: '127.0.0.1',
    get: jest.fn().mockReturnValue('test-agent')
  } as unknown as Request;

  logAccess(mockReq, 'User accessed endpoint');
  expect(logger.info).toHaveBeenCalledWith({
    type: 'ACCESS',
    method: 'GET',
    url: '/api/test',
    message: 'User accessed endpoint',
    ip: '127.0.0.1',
    userAgent: 'test-agent'
  });
});
```

### 4. Database Logging Tests

```typescript
it('should log database operations', () => {
  const data = { query: 'SELECT * FROM users' };
  logDatabase('Database operation', data);
  expect(logger.info).toHaveBeenCalledWith({
    type: 'DATABASE',
    message: 'Database operation',
    data
  });
});

it('should log database errors', () => {
  const error = new Error('Database error');
  logDatabaseError('Query failed', error);
  expect(logger.error).toHaveBeenCalledWith({
    type: 'DATABASE',
    message: 'Query failed',
    error: error.message,
    stack: error.stack
  });
});

it('should log database queries', () => {
  const query = 'SELECT * FROM users WHERE id = ?';
  const params = { id: 1 };
  const duration = 150;
  logDatabaseQuery(query, params, duration);
  expect(logger.debug).toHaveBeenCalledWith({
    type: 'DATABASE_QUERY',
    query,
    params,
    duration: '150ms'
  });
});
```

### 5. File System Operations Tests

```typescript
describe('File System Operations', () => {
  const mockFs = {
    existsSync: jest.fn(),
    mkdirSync: jest.fn()
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockFs.existsSync.mockReturnValue(false);
    process.env.NODE_ENV = 'production';
    process.env.LOG_DIR = 'test-logs';
  });

  it('should create log directory when logger module is loaded', () => {
    expect(mockFs.mkdirSync).toHaveBeenCalledWith('test-logs', { recursive: true });
  });

  it('should not create log directory if it already exists', () => {
    mockFs.existsSync.mockReturnValue(true);
    expect(mockFs.mkdirSync).not.toHaveBeenCalled();
  });
});
```

## Best Practices

1. **Reset Mocks**: Luôn sử dụng `jest.clearAllMocks()` trong `beforeEach` để đảm bảo mỗi test case bắt đầu với một trạng thái sạch.

2. **Mock Dependencies**: Mock tất cả các dependencies bên ngoài (fs, path, winston, etc.) để đảm bảo test chạy độc lập.

3. **Test Coverage**: Đảm bảo test tất cả các cấp độ log (error, warn, info, debug) và các helper methods.

4. **Environment Variables**: Test các trường hợp khác nhau của biến môi trường (development vs production).

5. **Error Handling**: Test các trường hợp lỗi và đảm bảo stack trace được ghi log đúng cách.

## Chạy Tests

```bash
# Chạy tất cả tests
npm test

# Chạy tests cho logger
npm test logger

# Chạy tests với coverage
npm test -- --coverage
```

## Lưu ý

- Đảm bảo môi trường test được cấu hình đúng với các biến môi trường cần thiết
- Kiểm tra coverage report để đảm bảo tất cả các code paths đều được test
- Cập nhật tests khi thêm các tính năng mới vào logger 

## Hướng Dẫn Viết Unit Test

### 1. Cấu Trúc File Test

```typescript
// logger.test.ts
import { logger, logError, logWarning, logInfo, logAccess, logDatabase, logDatabaseError, logDatabaseQuery } from '../logger';
import { Request } from 'express';

// Mock các dependencies
jest.mock('fs');
jest.mock('path');
jest.mock('winston');
jest.mock('winston-daily-rotate-file');
jest.mock('rotating-file-stream');

describe('Logger Unit Tests', () => {
  // Setup và teardown
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  // Test cases sẽ được viết ở đây
});
```

### 2. Các Bước Viết Unit Test

#### Bước 1: Xác định Test Case
- Xác định chức năng cần test
- Xác định các input và output mong đợi
- Xác định các edge cases cần test

Ví dụ:
```typescript
describe('logError function', () => {
  it('should handle error with message and stack trace', () => {
    // Test case 1
  });

  it('should handle error without stack trace', () => {
    // Test case 2
  });

  it('should handle error with metadata', () => {
    // Test case 3
  });
});
```

#### Bước 2: Setup Test Data
```typescript
describe('logError function', () => {
  let error: Error;
  let metadata: Record<string, any>;

  beforeEach(() => {
    error = new Error('Test error');
    metadata = { userId: 123, action: 'test' };
  });

  it('should handle error with message and stack trace', () => {
    // Test implementation
  });
});
```

#### Bước 3: Viết Test Implementation
```typescript
it('should handle error with message and stack trace', () => {
  // Arrange
  const error = new Error('Test error');
  const message = 'Error occurred';

  // Act
  logError(message, error);

  // Assert
  expect(logger.error).toHaveBeenCalledWith({
    message,
    error: error.message,
    stack: error.stack
  });
});
```

### 3. Các Pattern Test Phổ Biến

#### Pattern 1: Testing Function Calls
```typescript
it('should call logger.error with correct parameters', () => {
  const message = 'Test error';
  logError(message);
  expect(logger.error).toHaveBeenCalledWith({ message });
});
```

#### Pattern 2: Testing Error Handling
```typescript
it('should handle undefined error gracefully', () => {
  const message = 'Test error';
  logError(message, undefined);
  expect(logger.error).toHaveBeenCalledWith({ message });
});
```

#### Pattern 3: Testing with Mocks
```typescript
it('should use mock request data correctly', () => {
  const mockReq = {
    method: 'GET',
    originalUrl: '/api/test',
    ip: '127.0.0.1',
    get: jest.fn().mockReturnValue('test-agent')
  } as unknown as Request;

  logAccess(mockReq, 'Test access');
  expect(logger.info).toHaveBeenCalledWith(expect.objectContaining({
    method: 'GET',
    url: '/api/test'
  }));
});
```

### 4. Testing Edge Cases

```typescript
describe('Edge Cases', () => {
  it('should handle null metadata', () => {
    logError('Test error', new Error(), null);
    expect(logger.error).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Test error'
    }));
  });

  it('should handle empty message', () => {
    logError('', new Error());
    expect(logger.error).toHaveBeenCalledWith(expect.objectContaining({
      message: ''
    }));
  });

  it('should handle circular references in metadata', () => {
    const circular: any = { a: 1 };
    circular.self = circular;
    logError('Test error', new Error(), circular);
    expect(logger.error).toHaveBeenCalled();
  });
});
```

### 5. Testing Async Functions

```typescript
describe('Async Logging', () => {
  it('should handle async logging operations', async () => {
    const asyncLog = async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
      logInfo('Async log');
    };

    await asyncLog();
    expect(logger.info).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Async log'
    }));
  });
});
```

### 6. Testing Environment Variables

```typescript
describe('Environment Configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should use production format in production', () => {
    process.env.NODE_ENV = 'production';
    const logger = require('../logger').logger;
    expect(logger.format).toBeDefined();
  });

  it('should use development format in development', () => {
    process.env.NODE_ENV = 'development';
    const logger = require('../logger').logger;
    expect(logger.format).toBeDefined();
  });
});
```

### 7. Tips cho Unit Testing

1. **Isolation**: Mỗi test case nên độc lập và không phụ thuộc vào kết quả của test case khác.

2. **Readability**: Đặt tên test case rõ ràng, mô tả đúng behavior cần test.

3. **Maintenance**: Sử dụng `beforeEach` và `afterEach` để setup và cleanup test data.

4. **Coverage**: Đảm bảo test coverage cho tất cả các code paths.

5. **Mocking**: Chỉ mock những gì cần thiết, tránh over-mocking.

6. **Assertions**: Sử dụng các assertion phù hợp và rõ ràng.

7. **Error Cases**: Luôn test các trường hợp lỗi và edge cases. 