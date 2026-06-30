import express from "express";
import request from "supertest";
import { resetEnvConfigForTests } from "../../../config/env.config";

describe("rate limit middleware", () => {
    const originalEnv = process.env;

    afterEach(() => {
        process.env = originalEnv;
        resetEnvConfigForTests();
        jest.resetModules();
    });

    it("returns the shared 429 error body after auth requests exceed the configured limit", async () => {
        process.env = {
            ...originalEnv,
            ALLOWED_ORIGINS: "http://localhost:3000",
            PORT: "3001",
            NODE_ENV: "dev",
            MONGO_DB_URI: "mongodb://localhost:27017/lis_test",
            JWT: "access-secret",
            JWT_EXPIRATION: "1h",
            JWT_REFRESH: "refresh-secret",
            JWT_REFRESH_EXPIRATION: "1d",
            AUTH_RATE_LIMIT_WINDOW_MS: "60000",
            AUTH_RATE_LIMIT_MAX: "1",
        };
        resetEnvConfigForTests();
        jest.resetModules();

        const { authRateLimiter } = await import("../../../middleware/rate-limit.middleware");
        const app = express();
        app.use(authRateLimiter);
        app.get("/limited", (_req, res) => {
            res.status(401).json({ success: false });
        });

        await request(app).get("/limited").expect(401);
        const response = await request(app).get("/limited").expect(429);

        expect(response.body).toEqual({
            message: "Quá nhiều yêu cầu, vui lòng thử lại sau",
            success: false,
        });
    });

    it("skips health checks while limiting normal routes globally", async () => {
        process.env = {
            ...originalEnv,
            ALLOWED_ORIGINS: "http://localhost:3000",
            PORT: "3001",
            NODE_ENV: "dev",
            MONGO_DB_URI: "mongodb://localhost:27017/lis_test",
            JWT: "access-secret",
            JWT_EXPIRATION: "1h",
            JWT_REFRESH: "refresh-secret",
            JWT_REFRESH_EXPIRATION: "1d",
            RATE_LIMIT_WINDOW_MS: "60000",
            RATE_LIMIT_MAX: "1",
        };
        resetEnvConfigForTests();
        jest.resetModules();

        const { globalRateLimiter } = await import("../../../middleware/rate-limit.middleware");
        const app = express();
        app.use(globalRateLimiter);
        app.get("/api/health", (_req, res) => {
            res.status(200).json({ ok: true });
        });
        app.get("/api/normal", (_req, res) => {
            res.status(200).json({ ok: true });
        });

        await request(app).get("/api/health").expect(200);
        await request(app).get("/api/health").expect(200);
        await request(app).get("/api/normal").expect(200);
        await request(app).get("/api/normal").expect(429);
    });
});
