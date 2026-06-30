import jwt from "jsonwebtoken";
import { hashRefreshToken } from "../../../utils/refresh-token";

const REFRESH_SECRET = "test-refresh-secret";
const ACCESS_SECRET = "test-access-secret";
const USER_ID = "507f1f77bcf86cd799439011";

const mockFindUserForRefresh = jest.fn();
const mockRotateRefreshTokenHash = jest.fn();
const mockRevokeUserSessions = jest.fn();
const mockUpdateUserRefreshToken = jest.fn();
const mockFindExtendedUserByUsername = jest.fn();

const mockIsTokenBlocked = jest.fn();
const mockAddTokenToBlockList = jest.fn();

jest.mock("../../../config/env.config", () => ({
    getEnvConfig: () => ({
        jwtconfig: {
            accessSecret: "test-access-secret",
            accessExpiration: "15m",
            refreshAccessSecret: "test-refresh-secret",
            refreshAccessExpiration: "1d",
        },
    }),
}));

jest.mock(
    "../../../modules/system-management/repositories/user.repository",
    () => ({
        UserRepository: jest.fn().mockImplementation(() => ({
            findUserForRefresh: mockFindUserForRefresh,
            rotateRefreshTokenHash: mockRotateRefreshTokenHash,
            revokeUserSessions: mockRevokeUserSessions,
            updateUserRefreshToken: mockUpdateUserRefreshToken,
            findExtendedUserByUsername: mockFindExtendedUserByUsername,
        })),
    })
);

jest.mock("../../../utils/token-cache", () => ({
    isTokenBlocked: (...args: unknown[]) => mockIsTokenBlocked(...args),
    addTokenToBlockList: (...args: unknown[]) => mockAddTokenToBlockList(...args),
    isJtiBlocked: jest.fn(),
}));

jest.mock("bcryptjs", () => ({
    compare: jest.fn().mockResolvedValue(true),
    genSalt: jest.fn().mockResolvedValue("salt"),
    hash: jest.fn().mockResolvedValue("hashed"),
}));

const signRefresh = (overrides: Record<string, unknown> = {}) =>
    jwt.sign(
        {
            userId: USER_ID,
            username: "tester",
            roles: ["lab"],
            grantAll: false,
            tokenVersion: 0,
            jti: "refresh-jti",
            ...overrides,
        },
        REFRESH_SECRET,
        { algorithm: "HS256", expiresIn: "1d" }
    );

const refreshUser = (overrides: Record<string, unknown> = {}) => ({
    _id: USER_ID,
    username: "tester",
    status: true,
    token_version: 0,
    password_reset_required: false,
    roles: [{ name: "lab", grant_all: false }],
    ...overrides,
});

const loadAuthService = () => {
    const { AuthService } = require("../../../services/auth.service");
    return new AuthService();
};

describe("AuthService.refreshToken", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsTokenBlocked.mockResolvedValue(false);
        mockAddTokenToBlockList.mockResolvedValue(undefined);
        mockRevokeUserSessions.mockResolvedValue(undefined);
    });

    it("rotates the stored hash and blocklists the consumed token on success", async () => {
        const token = signRefresh();
        mockFindUserForRefresh.mockResolvedValue(
            refreshUser({ refresh_token: hashRefreshToken(token) })
        );
        mockRotateRefreshTokenHash.mockResolvedValue({ _id: USER_ID });

        const service = loadAuthService();
        const result = await service.refreshToken(token);

        expect(result.accessToken).toBeTruthy();
        expect(result.newRefreshToken).toBeTruthy();
        expect(mockRotateRefreshTokenHash).toHaveBeenCalledWith(
            USER_ID,
            hashRefreshToken(token),
            hashRefreshToken(result.newRefreshToken)
        );
        expect(mockAddTokenToBlockList).toHaveBeenCalledWith(token, "1d", "refresh");
        expect(mockRevokeUserSessions).not.toHaveBeenCalled();
        // new token must verify under HS256 with the access secret
        expect(() =>
            jwt.verify(result.accessToken, ACCESS_SECRET, { algorithms: ["HS256"] })
        ).not.toThrow();
    });

    it("detects reuse (hash mismatch) and revokes all sessions", async () => {
        const token = signRefresh();
        mockFindUserForRefresh.mockResolvedValue(
            refreshUser({ refresh_token: hashRefreshToken("a-different-token") })
        );

        const service = loadAuthService();
        await expect(service.refreshToken(token)).rejects.toThrow(/reuse/i);

        expect(mockRevokeUserSessions).toHaveBeenCalledWith(USER_ID);
        expect(mockRotateRefreshTokenHash).not.toHaveBeenCalled();
    });

    it("rejects a blocklisted refresh token without loading the user", async () => {
        const token = signRefresh();
        mockIsTokenBlocked.mockResolvedValue(true);

        const service = loadAuthService();
        await expect(service.refreshToken(token)).rejects.toThrow();

        expect(mockFindUserForRefresh).not.toHaveBeenCalled();
        expect(mockRotateRefreshTokenHash).not.toHaveBeenCalled();
    });

    it("rejects a token from an older token_version generation", async () => {
        const token = signRefresh({ tokenVersion: 0 });
        mockFindUserForRefresh.mockResolvedValue(
            refreshUser({ token_version: 1, refresh_token: hashRefreshToken(token) })
        );

        const service = loadAuthService();
        await expect(service.refreshToken(token)).rejects.toThrow();

        expect(mockRotateRefreshTokenHash).not.toHaveBeenCalled();
    });

    it("rejects when the atomic rotation loses the race", async () => {
        const token = signRefresh();
        mockFindUserForRefresh.mockResolvedValue(
            refreshUser({ refresh_token: hashRefreshToken(token) })
        );
        mockRotateRefreshTokenHash.mockResolvedValue(null);

        const service = loadAuthService();
        await expect(service.refreshToken(token)).rejects.toThrow();
    });
});

describe("AuthService.login", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUpdateUserRefreshToken.mockResolvedValue(undefined);
    });

    it("stores a SHA-256 hash of the refresh token, never the raw token", async () => {
        mockFindExtendedUserByUsername.mockResolvedValue({
            _id: USER_ID,
            username: "tester",
            password: "bcrypt-hash",
            status: true,
            password_reset_required: false,
            token_version: 0,
            roles: [{ name: "lab", grant_all: false, permissions: [] }],
            detail_user: {},
        });

        const service = loadAuthService();
        const result = await service.login("tester", "password");

        expect(mockUpdateUserRefreshToken).toHaveBeenCalledWith(
            USER_ID,
            hashRefreshToken(result.refreshToken)
        );
        const storedValue = mockUpdateUserRefreshToken.mock.calls[0][1];
        expect(storedValue).not.toBe(result.refreshToken);
        expect(storedValue).toMatch(/^[0-9a-f]{64}$/);
    });
});
