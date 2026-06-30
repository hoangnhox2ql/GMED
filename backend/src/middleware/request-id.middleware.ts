import { randomUUID } from "crypto";
import { NextFunction, Request, Response } from "express";

const REQUEST_ID_HEADER = "X-Request-Id";
const REQUEST_ID_PATTERN = /^[a-zA-Z0-9._:-]{8,128}$/;

const normalizeRequestId = (value: unknown) => {
    if (typeof value !== "string") {
        return null;
    }

    const trimmed = value.trim();
    return REQUEST_ID_PATTERN.test(trimmed) ? trimmed : null;
};

export const requestIdMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const incomingRequestId = normalizeRequestId(req.header(REQUEST_ID_HEADER));
    const requestId = incomingRequestId || randomUUID();

    req.requestId = requestId;
    res.setHeader(REQUEST_ID_HEADER, requestId);

    next();
};

