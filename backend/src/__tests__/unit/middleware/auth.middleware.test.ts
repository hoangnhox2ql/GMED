import jwt from "jsonwebtoken";

const mockFindExtendedUserById = jest.fn();
const mockIsJtiBlocked = jest.fn();

jest.mock("../../../config/env.config", () => ({
    getEnvConfig: () => ({
        jwtconfig: {
            accessSecret: "access-secret",
        },
    }),
}));

jest.mock("../../../modules/system-management/repositories/user.repository", () => ({
    UserRepository: jest.fn().mockImplementation(() => ({
        findExtendedUserById: mockFindExtendedUserById,
    })),
}));

jest.mock("../../../utils/token-cache", () => ({
    isJtiBlocked: mockIsJtiBlocked,
}));

jest.mock("jsonwebtoken", () => ({
    verify: jest.fn(),
}));

describe("authMiddleware", () => {
    const createRequest = () => ({
        headers: {
            authorization: "Bearer access-token",
        },
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("verifies the JWT before checking blocklist state", async () => {
        const authMiddleware = (await import("../../../middleware/auth.middleware")).default;
        (jwt.verify as jest.Mock).mockImplementationOnce(() => {
            const error = new Error("invalid");
            (error as any).name = "JsonWebTokenError";
            throw error;
        });
        const next = jest.fn();

        await authMiddleware(createRequest() as any, {} as any, next);

        expect(jwt.verify).toHaveBeenCalledWith("access-token", "access-secret", {
            algorithms: ["HS256"],
        });
        expect(mockIsJtiBlocked).not.toHaveBeenCalled();
        expect(mockFindExtendedUserById).not.toHaveBeenCalled();
        expect(next.mock.calls[0][0].message).toBe("Có lỗi xảy ra khi xác thực token");
    });

    it("rejects verified tokens whose jti is blocked", async () => {
        const authMiddleware = (await import("../../../middleware/auth.middleware")).default;
        (jwt.verify as jest.Mock).mockReturnValueOnce({
            userId: "507f1f77bcf86cd799439011",
            jti: "blocked-jti",
        });
        mockIsJtiBlocked.mockResolvedValueOnce(true);
        const next = jest.fn();

        await authMiddleware(createRequest() as any, {} as any, next);

        expect(mockIsJtiBlocked).toHaveBeenCalledWith("blocked-jti");
        expect(mockFindExtendedUserById).not.toHaveBeenCalled();
        expect(next.mock.calls[0][0].message).toBe("Token đã hết hạn");
    });
});
