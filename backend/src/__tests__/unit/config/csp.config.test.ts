import { resetEnvConfigForTests } from "../../../config/env.config";

describe("cspOptions", () => {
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

    it("builds connect-src from trimmed cached env origins", async () => {
        const { cspOptions } = await import("../../../config/csp.config");

        expect(cspOptions!.directives?.connectSrc).toEqual([
            "'self'",
            "http://localhost:3000",
            "https://example.com",
        ]);
    });
});
