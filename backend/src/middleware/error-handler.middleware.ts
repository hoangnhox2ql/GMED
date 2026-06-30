import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import HttpException from "../errors/http-exception.error";
import { isProductionEnv } from "../config/env.config";
import { logger } from "../config/logger";

const errorHandlerMiddleware = (
    err: any,
    req: Request,
    res: Response,
    _next: NextFunction
) => {
    const defaultError = {
        statusCode: 500,
        msg: "Có lỗi xảy ra, vui lòng thử lại sau",
    };

    // Xử lý các loại lỗi cụ thể
    if (err instanceof HttpException) {
        defaultError.statusCode = err.statusCode;
        defaultError.msg = err.message;
    } else if (err instanceof ZodError) {
        defaultError.statusCode = 400;
        defaultError.msg = err.errors.map(
            (item) => `${item.path}: ${item.message}`
        )[0];
    } else if (err.name === "ValidationError") {
        defaultError.statusCode = 400;
        defaultError.msg = Object.values(err.errors as { message: string }[])
            .map((item) => item?.message)
            .join(",");
    } else if (err.name === "CastError") {
        defaultError.statusCode = 400;
        defaultError.msg = `Không tìm thấy tài nguyên. Invalid :${err.path}`;
    } else if (err.name === "MulterError") {
        if (err.message === "File too large") {
            defaultError.statusCode = 413;
            // defaultError.msg = err.message;
            defaultError.msg = "Kích thước file quá lớn";
        } else if (err.message === "Unexpected field") {
            defaultError.statusCode = 400;
            defaultError.msg = "Chỉ được phép tải lên 1 ảnh";
        }
    } else if (err.code && err.code === 11000) {
        defaultError.statusCode = 400;
        const duplicateField = Object.keys(err.keyValue)[0];
        defaultError.msg = `${duplicateField} đã tồn tại trong hệ thống`;
    }

    const shouldLogStack = defaultError.statusCode >= 500 || !isProductionEnv();
    const logPayload = {
        message: defaultError.msg,
        statusCode: defaultError.statusCode,
        method: req.method,
        url: req.originalUrl || req.url,
        requestId: req.requestId,
        stack: shouldLogStack ? err?.stack : undefined,
    };

    if (defaultError.statusCode >= 500) {
        logger.error(logPayload);
    } else {
        logger.warn(logPayload);
    }

    // Đính kèm thông tin lỗi vào req để Morgan sử dụng
    req.errorMessage = defaultError.msg;

    const responseBody: Record<string, any> = {
        message: defaultError.msg,
        success: false,
    };

    if (!isProductionEnv()) {
        responseBody.stack = err.stack;
    }

    // Trả phản hồi lỗi tới client
    res.status(defaultError.statusCode).json(responseBody);
};

export default errorHandlerMiddleware;
