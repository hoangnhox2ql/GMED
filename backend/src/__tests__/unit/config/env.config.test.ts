import { getEnvConfig, isProductionEnv, resetEnvConfigForTests } from "../../../config/env.config";

describe("env config", () => {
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

    it("parses and memoizes runtime config", () => {
        const first = getEnvConfig();
        process.env.PORT = "9999";
        const second = getEnvConfig();

        expect(first).toBe(second);
        expect(second.port).toBe(3001);
        expect(second.jwtconfig.accessSecret).toBe("access-secret");
        expect(second.allowedOrigins).toEqual(["http://localhost:3000"]);
        expect(second.bodyLimit).toBe("1mb");
        expect(second.trustProxy).toBe(false);
        expect(second.outboundHttp.timeoutMs).toBe(5000);
        expect(second.outboundHttp.allowedHosts).toEqual([]);
        expect(second.outboundHttp.allowPrivateNetworks).toBe(true);
        expect(second.rateLimit).toEqual({
            windowMs: 15 * 60 * 1000,
            max: 10000,
            authWindowMs: 15 * 60 * 1000,
            authMax: 100,
        });
        expect(second.mongo).toEqual({
            serverSelectionTimeoutMS: 10000,
            maxPoolSize: 20,
            minPoolSize: 0,
            autoIndex: true,
        });
        expect(second.his).toEqual({
            hmacSecret: "",
            hmacClientId: "",
            mockEnabled: false,
        });
    });

    it("trims allowed origin config values", () => {
        process.env.ALLOWED_ORIGINS = "http://localhost:3000, https://example.com";
        resetEnvConfigForTests();

        expect(getEnvConfig().allowedOrigins).toEqual([
            "http://localhost:3000",
            "https://example.com",
        ]);
    });

    it("recognizes both prod and production as production environments", () => {
        expect(isProductionEnv("prod")).toBe(true);
        expect(isProductionEnv("production")).toBe(true);
        expect(isProductionEnv("dev")).toBe(false);
    });

    it("parses optional body, outbound HTTP, and Mongo pool config", () => {
        process.env.BODY_LIMIT = "512kb";
        process.env.LOG_DIR = "test-logs";
        process.env.TRUST_PROXY = "1";
        process.env.OUTBOUND_HTTP_TIMEOUT_MS = "2500";
        process.env.OUTBOUND_HTTP_ALLOWED_HOSTS = "workstation.local, 10.0.0.5";
        process.env.OUTBOUND_HTTP_ALLOW_PRIVATE_NETWORKS = "false";
        process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS = "1500";
        process.env.MONGO_MAX_POOL_SIZE = "7";
        process.env.MONGO_MIN_POOL_SIZE = "1";
        process.env.RATE_LIMIT_WINDOW_MS = "60000";
        process.env.RATE_LIMIT_MAX = "500";
        process.env.AUTH_RATE_LIMIT_WINDOW_MS = "30000";
        process.env.AUTH_RATE_LIMIT_MAX = "5";
        resetEnvConfigForTests();

        expect(getEnvConfig()).toMatchObject({
            bodyLimit: "512kb",
            logDir: "test-logs",
            trustProxy: 1,
            outboundHttp: {
                timeoutMs: 2500,
                allowedHosts: ["workstation.local", "10.0.0.5"],
                allowPrivateNetworks: false,
            },
            mongo: {
                serverSelectionTimeoutMS: 1500,
                maxPoolSize: 7,
                minPoolSize: 1,
            },
            rateLimit: {
                windowMs: 60000,
                max: 500,
                authWindowMs: 30000,
                authMax: 5,
            },
        });
    });

    it("rejects invalid rate limit config", () => {
        process.env.AUTH_RATE_LIMIT_MAX = "0";
        resetEnvConfigForTests();

        expect(() => getEnvConfig()).toThrow();
    });

    it("warns in production when outbound allowlist is empty", () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation();
        process.env.NODE_ENV = "production";
        process.env.JWT = "prod-access-secret-0123456789-abcdefgh";
        process.env.JWT_REFRESH = "prod-refresh-secret-0123456789-abcdefgh";
        process.env.HIS_HMAC_SECRET = "prod-his-hmac-secret-0123456789-abcdefgh";
        process.env.HIS_HMAC_CLIENT_ID = "prod-his-client";
        delete process.env.OUTBOUND_HTTP_ALLOWED_HOSTS;
        resetEnvConfigForTests();

        expect(getEnvConfig().outboundHttp.allowedHosts).toEqual([]);
        expect(getEnvConfig().outboundHttp.allowPrivateNetworks).toBe(false);
        expect(warnSpy).toHaveBeenCalledWith(
            "OUTBOUND_HTTP_ALLOWED_HOSTS is empty in production; outbound HTTP allowlist is not enforced."
        );

        warnSpy.mockRestore();
    });

    it("throws instead of exiting when env is invalid", () => {
        const exitSpy = jest.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit called");
        }) as never);
        delete process.env.MONGO_DB_URI;
        resetEnvConfigForTests();

        expect(() => getEnvConfig()).toThrow();
        expect(exitSpy).not.toHaveBeenCalled();

        exitSpy.mockRestore();
    });

    describe("production secret hardening", () => {
        const STRONG_ACCESS = "prod-access-secret-0123456789-abcdefgh";
        const STRONG_REFRESH = "prod-refresh-secret-0123456789-abcdefgh";
        const STRONG_HIS = "prod-his-hmac-secret-0123456789-abcdefgh";

        beforeEach(() => {
            process.env.NODE_ENV = "production";
            process.env.JWT = STRONG_ACCESS;
            process.env.JWT_REFRESH = STRONG_REFRESH;
            process.env.HIS_HMAC_SECRET = STRONG_HIS;
            process.env.HIS_HMAC_CLIENT_ID = "prod-his-client";
            process.env.OUTBOUND_HTTP_ALLOWED_HOSTS = "his.internal";
            resetEnvConfigForTests();
        });

        it("accepts strong, distinct secrets in production", () => {
            expect(() => getEnvConfig()).not.toThrow();
        });

        it("rejects a JWT access secret shorter than 32 characters", () => {
            process.env.JWT = "short-access-secret";
            resetEnvConfigForTests();
            expect(() => getEnvConfig()).toThrow();
        });

        it("rejects a JWT refresh secret shorter than 32 characters", () => {
            process.env.JWT_REFRESH = "short-refresh-secret";
            resetEnvConfigForTests();
            expect(() => getEnvConfig()).toThrow();
        });

        it("rejects identical access and refresh secrets", () => {
            process.env.JWT_REFRESH = STRONG_ACCESS;
            resetEnvConfigForTests();
            expect(() => getEnvConfig()).toThrow();
        });

        it("rejects placeholder 'change-me' secrets even when long enough", () => {
            process.env.JWT = "change-me-access-secret-padding-0123456789";
            resetEnvConfigForTests();
            expect(() => getEnvConfig()).toThrow();
        });

        it("rejects a weak HIS HMAC secret", () => {
            process.env.HIS_HMAC_SECRET = "short-his";
            resetEnvConfigForTests();
            expect(() => getEnvConfig()).toThrow();
        });

        it("disables Mongo autoIndex by default in production", () => {
            expect(getEnvConfig().mongo.autoIndex).toBe(false);
        });

        it("respects MONGO_AUTO_INDEX override in production", () => {
            process.env.MONGO_AUTO_INDEX = "true";
            resetEnvConfigForTests();
            expect(getEnvConfig().mongo.autoIndex).toBe(true);
        });
    });

    it("enables Mongo autoIndex by default in development", () => {
        expect(getEnvConfig().mongo.autoIndex).toBe(true);
    });

    it("provides report PDF defaults", () => {
        expect(getEnvConfig().report).toEqual({
            pdfMaxConcurrency: 2,
            pdfTimeoutMs: 60000,
        });
    });

    it("parses report PDF overrides", () => {
        process.env.REPORT_PDF_MAX_CONCURRENCY = "4";
        process.env.REPORT_PDF_TIMEOUT_MS = "120000";
        resetEnvConfigForTests();
        expect(getEnvConfig().report).toEqual({
            pdfMaxConcurrency: 4,
            pdfTimeoutMs: 120000,
        });
    });
});
