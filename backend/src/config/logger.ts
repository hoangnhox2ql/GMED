/**
 * Logger Module
 * 
 * A comprehensive logging system built with Winston and Morgan that provides:
 * - Multiple log levels (error, warn, info, debug)
 * - Daily rotating file logs
 * - Separate logs for errors, combined logs, and database operations
 * - Console logging in development
 * - Access logging with Morgan
 * - Exception and rejection handling
 * 
 * Configuration:
 * - Environment variables:
 *   - NODE_ENV: 'dev' | 'prod' (default: 'dev')
 *   - LOG_DIR: Directory for log files (default: 'logs')
 * 
 * Log Files Structure:
 * /logs
 *   /YYYY/MM/DD/
 *     - error.log: Error level logs
 *     - combined.log: All logs
 *     - database.log: Database related logs
 *     - access.log: HTTP access logs
 *   - exceptions.log: Uncaught exceptions
 *   - rejections.log: Unhandled rejections
 * 
 * Usage:
 * ```typescript
 * // Basic logging
 * logger.error('Error message', error);
 * logger.warn('Warning message');
 * logger.info('Info message');
 * logger.debug('Debug message');
 * 
 * // Helper methods
 * logError('Error occurred', error, { context: 'user-service' });
 * logWarning('Warning message', { userId: 123 });
 * logInfo('Info message', { action: 'login' });
 * logAccess(req, 'User logged in');
 * logDatabase('Query executed', { query: 'SELECT * FROM users' });
 * logDatabaseError('Query failed', error);
 * logDatabaseQuery('SELECT * FROM users', { id: 1 }, 150);
 * ```
 * 
 * Features:
 * - Automatic log rotation (daily)
 * - Log compression (zipped archives)
 * - Maximum file size: 20MB
 * - Retention period: 14 days
 * - Colorized console output in development
 * - JSON format in production
 * - IP address logging in production
 * - User agent logging
 * - Request/response timing
 * - Stack traces for errors
 */

import fs from "fs";
import path from "path";

import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";
import morgan from "morgan";
import { createStream } from "rotating-file-stream";
import { Request, Response } from "express";
import { getEnvConfig, isProductionEnv } from "./env.config";

const { format, createLogger, transports } = winston;
const { printf, combine, timestamp, colorize, uncolorize, errors } = format;

// ============= Environment Configuration =============
const resolveLoggerConfig = () => {
    const canUseRuntimeConfig = [
        "ALLOWED_ORIGINS",
        "PORT",
        "NODE_ENV",
        "MONGO_DB_URI",
        "JWT",
        "JWT_REFRESH",
    ].every((key) => Boolean(process.env[key]));

    if (canUseRuntimeConfig) {
        try {
            const envConfig = getEnvConfig();
            return {
                env: envConfig.env,
                logDir: envConfig.logDir,
            };
        } catch {
            // Logger must remain import-safe; bootstrap validates env separately.
        }
    }

    return {
        env: process.env.NODE_ENV || "dev",
        logDir: process.env.LOG_DIR || "logs",
    };
};

const loggerConfig = resolveLoggerConfig();
const isProduction = isProductionEnv(loggerConfig.env);
const logDir = loggerConfig.logDir;

// ============= Directory Management =============
// Ensure log directory exists
const ensureLogDir = (dirPath: string) => {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
};

// Create base log directory
ensureLogDir(logDir);

// Create today's log directory
const today = new Date();
const year = today.getFullYear();
const month = String(today.getMonth() + 1).padStart(2, '0');
const day = String(today.getDate()).padStart(2, '0');
const todayLogDir = path.join(logDir, year.toString(), month, day);
ensureLogDir(todayLogDir);

// ============= Log Formats =============
// Console format
const consoleFormat = printf(({ level, message, timestamp, stack, ...metadata }) => {
    const metaStr = Object.keys(metadata).length ? `\nMetadata: ${JSON.stringify(metadata, null, 2)}` : '';
    return `${timestamp} [${level.toUpperCase()}]: ${stack || message}${metaStr}`;
});

// File format
const fileFormat = printf(({ level, message, timestamp, ...metadata }) => {
    return JSON.stringify({
        timestamp,
        level: level.toUpperCase(),
        message,
        ...metadata
    });
});

// ============= Winston Transports =============
// Error log transport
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

// Combined log transport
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

// Database log transport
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

// ============= Winston Logger =============
export const logger = createLogger({
    level: isProduction ? "info" : "debug",
    format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        errors({ stack: true }),
        !isProduction ?
            combine(colorize(), consoleFormat) :
            combine(uncolorize(), fileFormat)
    ),
    transports: [
        ...(!isProduction ? [
            new transports.Console({
                format: combine(
                    colorize(),
                    consoleFormat
                )
            })
        ] : []),
        // File transports
        ...(isProduction ? [fileTransport, combinedFileTransport, databaseFileTransport] : [])
    ],
    // Exception handling
    exceptionHandlers: [
        new transports.File({ 
            filename: 'exceptions.log',
            dirname: logDir
        })
    ],
    // Rejection handling
    rejectionHandlers: [
        new transports.File({ 
            filename: 'rejections.log',
            dirname: logDir
        })
    ],
    // Don't exit on error
    exitOnError: false
});

// ============= Helper Methods =============
export const logError = (message: string, error?: any, metadata?: any) => {
    logger.error({
        message,
        error: error?.message || error,
        stack: error?.stack,
        ...metadata
    });
};

export const logWarning = (message: string, metadata?: any) => {
    logger.warn({
        message,
        ...metadata
    });
};

export const logInfo = (message: string, metadata?: any) => {
    logger.info({
        message,
        ...metadata
    });
};

export const logAccess = (req: Request, message: string) => {
    logger.info({
        type: 'ACCESS',
        method: req.method,
        url: req.originalUrl,
        message,
        ip: req.ip,
        userAgent: req.get('user-agent')
    });
};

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

// ============= Morgan Access Logger =============
// IP format based on environment
const getIPFormat = () => (isProduction ? ":remote-addr - " : "");

// Access log stream
const accessLogStream = createStream('access.log', {
    interval: "1d", // Rotate logs daily
    path: todayLogDir,
});

// Custom tokens for Morgan
morgan.token('status-color', (req: Request, res: Response) => {
    const status = res.statusCode;
    if (status >= 500) return '\x1b[31m'; // red
    if (status >= 400) return '\x1b[33m'; // yellow
    if (status >= 300) return '\x1b[36m'; // cyan
    if (status >= 200) return '\x1b[32m'; // green
    return '\x1b[0m'; // no color
});

morgan.token('status-reset', () => '\x1b[0m');

// Access log format
const logFormat = `${getIPFormat()}:status-color :method :url :status :response-time ms - :res[content-length] :user-agent:status-reset`;

// Access logger middleware
export const accessLogger = morgan(logFormat, {
    stream: accessLogStream,
    skip: (req: Request) => req.path === '/health' // Skip health check requests
});

// Development console logging
if (!isProduction) {
    logger.debug("Development environment: Logging requests to console.");
}
