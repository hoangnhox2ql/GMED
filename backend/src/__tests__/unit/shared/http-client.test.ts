import { AxiosHttpClient } from "../../../shared/http/http-client";
import { resetEnvConfigForTests } from "../../../config/env.config";

describe("AxiosHttpClient", () => {
    const originalEnv = process.env;

    beforeEach(() => {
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
        jest.restoreAllMocks();
    });

    it("validates outbound URL policy before calling axios", async () => {
        process.env.OUTBOUND_HTTP_ALLOWED_HOSTS = "workstation.local";
        resetEnvConfigForTests();
        const instance = {
            get: jest.fn(),
        };
        const client = new AxiosHttpClient(instance as any);

        await expect(
            client.get("http://blocked.local/api")
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "Outbound request host is not in the allowlist",
        });
        expect(instance.get).not.toHaveBeenCalled();
    });

    it("keeps the configured default timeout when URL policy passes", async () => {
        const instance = {
            get: jest.fn().mockResolvedValue({ status: 200, data: { ok: true } }),
        };
        const client = new AxiosHttpClient(instance as any, 1234);

        await expect(client.get("http://workstation.local/api")).resolves.toEqual({
            status: 200,
            data: { ok: true },
        });
        expect(instance.get).toHaveBeenCalledWith("http://workstation.local/api", {
            timeout: 1234,
        });
    });
});
