import notFoundMiddleware from "../../../middleware/notFound.middleware";

jest.mock("../../../config/logger", () => ({
    logger: {
        warn: jest.fn(),
    },
}));

describe("notFoundMiddleware", () => {
    it("returns a generic not found error without echoing the original URL", () => {
        const req: any = {
            method: "GET",
            path: "/missing",
            originalUrl: "/missing?token=secret",
            ip: "127.0.0.1",
        };
        const next = jest.fn();

        notFoundMiddleware(req, {} as any, next);

        expect(next).toHaveBeenCalledTimes(1);
        const error = next.mock.calls[0][0];
        expect(error.message).toBe("Không tìm thấy tài nguyên");
        expect(error.message).not.toContain("token=secret");
    });
});
