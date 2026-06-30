import { resetEnvConfigForTests } from "../../../config/env.config";

describe("corsOptions", () => {
    const originalEnv = process.env;

    beforeEach(() => {
        jest.resetModules();
        process.env = {
            ...originalEnv,
            ALLOWED_ORIGINS: "http://localhost:3000, https://example.com",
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

    it("allows configured origins after trimming env values", async () => {
        const { corsOptions } = await import("../../../config/cors-options");
        const callback = jest.fn();

        (corsOptions.origin as Function)("https://example.com", callback);

        expect(callback).toHaveBeenCalledWith(null, true);
    });

    it("rejects origins outside the configured allowlist", async () => {
        const { corsOptions } = await import("../../../config/cors-options");
        const callback = jest.fn();

        (corsOptions.origin as Function)("https://blocked.example.com", callback);

        expect(callback.mock.calls[0][0]).toBeInstanceOf(Error);
        expect(callback.mock.calls[0][0]).toMatchObject({
            statusCode: 403,
            message: "CORS policy does not allow this origin",
        });
        expect(callback.mock.calls[0][1]).toBeUndefined();
    });
});
