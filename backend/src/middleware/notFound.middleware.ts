import { NextFunction, Request, Response } from "express";
import NotFoundError from "../errors/not-found.error";
import { logger } from "../config/logger";

const notFoundMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    logger.warn("[404] Not Found", {
        method: req.method,
        path: req.path,
        ip: req.ip,
    });
    const error = new NotFoundError("Không tìm thấy tài nguyên");
    next(error);
};

export default notFoundMiddleware;
