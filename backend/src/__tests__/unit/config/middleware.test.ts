import express from "express";
import { resetEnvConfigForTests } from "../../../config/env.config";

describe("configureMiddleware", () => {
    const originalEnv = process.env;

    beforeEach(() => {
        jest.resetModules();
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
        };
        resetEnvConfigForTests();
    });

    afterEach(() => {
        process.env = originalEnv;
        resetEnvConfigForTests();
    });

    it("keeps trust proxy disabled by default", async () => {
        const { configureMiddleware } = await import("../../../config/middleware");
        const app = express();

        configureMiddleware(app);

        expect(app.get("trust proxy")).toBe(false);
    });

    it("sets trust proxy when configured", async () => {
        process.env.TRUST_PROXY = "1";
        resetEnvConfigForTests();

        const { configureMiddleware } = await import("../../../config/middleware");
        const app = express();

        configureMiddleware(app);

        expect(app.get("trust proxy")).toBe(1);
    });
});

