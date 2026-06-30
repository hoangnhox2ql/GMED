import { logger, logError, logWarning, logInfo, logAccess, logDatabase, logDatabaseError, logDatabaseQuery } from '../../../config/logger';
import fs from 'fs';
import path from 'path';
import { Request } from 'express';

// Mock fs and path modules
jest.mock('fs');
jest.mock('path');

// Mock path.join to return a predictable path
(path.join as jest.Mock).mockImplementation((...args) => args.join('/'));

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

describe('Logger Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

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
  });
  // Khai báo các mock rõ ràng
  const mockFs = {
    existsSync: jest.fn(),
    mkdirSync: jest.fn()
  };

  // Sử dụng manual mocking
  jest.mock('fs', () => mockFs);

  describe('File System Operations', () => {
    let loggerModule: any;

    beforeEach(() => {
      // Reset mock data
      jest.clearAllMocks();

      // Thiết lập giá trị trả về
      mockFs.existsSync.mockReturnValue(false);

      // Set environment
      process.env.NODE_ENV = 'production';
      process.env.LOG_DIR = 'test-logs';

      // Reset module cache và load logger
      jest.resetModules();
      loggerModule = require('../../../config/logger');
    });

    it('should create log directory when logger module is loaded', () => {
      expect(mockFs.mkdirSync).toHaveBeenCalledWith('test-logs', { recursive: true });
    });

    it('should not create log directory if it already exists', () => {
      jest.clearAllMocks();
      mockFs.existsSync.mockReturnValue(true);

      jest.resetModules();
      const newLoggerModule = require('../../../config/logger');

      expect(mockFs.mkdirSync).not.toHaveBeenCalled();
    });
  });

}); 
