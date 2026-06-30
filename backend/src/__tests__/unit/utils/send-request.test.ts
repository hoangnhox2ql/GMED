import { sendRequest } from "../../../utils/send-request";
import { resetEnvConfigForTests } from "../../../config/env.config";

describe("sendRequest", () => {
    const originalFetch = global.fetch;
    const originalConsoleLog = console.log;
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
        global.fetch = jest.fn() as any;
        console.log = jest.fn();
    });

    afterEach(() => {
        process.env = originalEnv;
        resetEnvConfigForTests();
        global.fetch = originalFetch;
        console.log = originalConsoleLog;
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it("posts JSON payloads to workstation endpoints", async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            headers: { get: jest.fn().mockReturnValue("application/json") },
            json: jest.fn().mockResolvedValue({ success: true }),
        });

        const response = await sendRequest(
            "http://workstation.local/api/tcp/connect",
            { server: "127.0.0.1", port: 5000 },
            "Fallback error"
        );

        expect(response).toEqual({ success: true });
        expect(global.fetch).toHaveBeenCalledWith(
            "http://workstation.local/api/tcp/connect",
            expect.objectContaining({
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ server: "127.0.0.1", port: 5000 }),
                signal: expect.any(AbortSignal),
            })
        );
    });

    it("throws workstation message when an HTTP response is not ok", async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: false,
            headers: { get: jest.fn().mockReturnValue("application/json") },
            json: jest.fn().mockResolvedValue({ message: "Port is busy" }),
        });

        await expect(
            sendRequest("http://workstation.local/api/SerialPort/open", {}, "Fallback")
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "Port is busy",
        });
    });

    it("throws fallback message when an HTTP error body has no message", async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: false,
            headers: { get: jest.fn().mockReturnValue("application/json") },
            json: jest.fn().mockResolvedValue({}),
        });

        await expect(
            sendRequest("http://workstation.local/api/tcp/connect", {}, "Fallback")
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "Fallback",
        });
    });

    it("wraps network failures in the configured business error", async () => {
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error("ECONNRESET"));

        await expect(
            sendRequest("http://workstation.local/api/tcp/connect", {}, "Fallback")
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "ECONNRESET",
        });
    });

    it("parses non-JSON successful responses safely", async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            headers: { get: jest.fn().mockReturnValue("text/plain") },
            text: jest.fn().mockResolvedValue("ok"),
        });

        await expect(
            sendRequest("http://workstation.local/api/tcp/connect", {}, "Fallback")
        ).resolves.toEqual({ message: "ok" });
    });

    it("rejects unsupported protocols before making a request", async () => {
        await expect(
            sendRequest("file:///etc/passwd", {}, "Fallback")
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "Unsupported outbound request protocol",
        });
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("rejects URL credentials before making a request", async () => {
        await expect(
            sendRequest("http://user:pass@workstation.local/api", {}, "Fallback")
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "Outbound request credentials are not allowed in URL",
        });
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("rejects cloud metadata endpoints before making a request", async () => {
        await expect(
            sendRequest("http://169.254.169.254/latest/meta-data", {}, "Fallback")
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "Outbound request host is not allowed",
        });
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("enforces optional outbound host allowlist", async () => {
        process.env.OUTBOUND_HTTP_ALLOWED_HOSTS = "workstation.local";
        resetEnvConfigForTests();

        await expect(
            sendRequest("http://blocked.local/api", {}, "Fallback")
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "Outbound request host is not in the allowlist",
        });
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("blocks private network hosts in production when no allowlist is configured", async () => {
        jest.spyOn(console, "warn").mockImplementation();
        process.env.NODE_ENV = "production";
        process.env.JWT = "prod-access-secret-0123456789-abcdefgh";
        process.env.JWT_REFRESH = "prod-refresh-secret-0123456789-abcdefgh";
        process.env.HIS_HMAC_SECRET = "prod-his-hmac-secret-0123456789-abcdefgh";
        process.env.HIS_HMAC_CLIENT_ID = "prod-his-client";
        delete process.env.OUTBOUND_HTTP_ALLOWED_HOSTS;
        resetEnvConfigForTests();

        await expect(
            sendRequest("http://127.0.0.1/api", {}, "Fallback")
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "Outbound request private network host is not allowed",
        });
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("allows explicitly allowlisted private network hosts in production", async () => {
        jest.spyOn(console, "warn").mockImplementation();
        process.env.NODE_ENV = "production";
        process.env.JWT = "prod-access-secret-0123456789-abcdefgh";
        process.env.JWT_REFRESH = "prod-refresh-secret-0123456789-abcdefgh";
        process.env.HIS_HMAC_SECRET = "prod-his-hmac-secret-0123456789-abcdefgh";
        process.env.HIS_HMAC_CLIENT_ID = "prod-his-client";
        process.env.OUTBOUND_HTTP_ALLOWED_HOSTS = "127.0.0.1";
        resetEnvConfigForTests();
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            headers: { get: jest.fn().mockReturnValue("application/json") },
            json: jest.fn().mockResolvedValue({ success: true }),
        });

        await expect(
            sendRequest("http://127.0.0.1/api", {}, "Fallback")
        ).resolves.toEqual({ success: true });
        expect(global.fetch).toHaveBeenCalled();
    });
});
