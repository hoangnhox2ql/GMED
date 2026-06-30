import { Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { getEnvConfig } from "../config/env.config";

const buildRateLimitResponse = (_req: Request, res: Response) => {
    res.status(429).json({
        message: "Quá nhiều yêu cầu, vui lòng thử lại sau",
        success: false,
    });
};

const env = getEnvConfig();

export const globalRateLimiter = rateLimit({
    windowMs: env.rateLimit.windowMs,
    max: env.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) =>
        req.path === "/health" || req.path.startsWith("/api/health"),
    handler: buildRateLimitResponse,
});

export const authRateLimiter = rateLimit({
    windowMs: env.rateLimit.authWindowMs,
    max: env.rateLimit.authMax,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: buildRateLimitResponse,
});
