import jwt from "jsonwebtoken";

import { addTokenToBlockList, isJtiBlocked, isTokenBlocked } from "../../../utils/token-cache";
import { TokenBlocklistModel } from "../../../models/token-blocklist.model";

jest.mock("../../../models/token-blocklist.model", () => ({
    TokenBlocklistModel: {
        updateOne: jest.fn(),
        exists: jest.fn(),
    },
}));

describe("token-cache Mongo blocklist", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("stores JWT jti with TTL metadata", async () => {
        const token = jwt.sign(
            { userId: "507f1f77bcf86cd799439011" },
            "secret",
            { jwtid: "access-jti", expiresIn: "1h" }
        );

        await addTokenToBlockList(token, "1h", "access");

        expect(TokenBlocklistModel.updateOne).toHaveBeenCalledWith(
            { jti: "access-jti" },
            expect.objectContaining({
                $setOnInsert: expect.objectContaining({
                    jti: "access-jti",
                    tokenType: "access",
                    expiresAt: expect.any(Date),
                }),
            }),
            { upsert: true }
        );
    });

    it("checks blocklist by jti without storing full token", async () => {
        (TokenBlocklistModel.exists as jest.Mock).mockResolvedValueOnce({ _id: "blocked" });
        const token = jwt.sign({ userId: "507f1f77bcf86cd799439011" }, "secret", {
            jwtid: "blocked-jti",
            expiresIn: "1h",
        });

        await expect(isTokenBlocked(token)).resolves.toBe(true);
        expect(TokenBlocklistModel.exists).toHaveBeenCalledWith({
            jti: "blocked-jti",
            expiresAt: { $gt: expect.any(Date) },
        });
    });

    it("checks a verified jti directly", async () => {
        (TokenBlocklistModel.exists as jest.Mock).mockResolvedValueOnce({ _id: "blocked" });

        await expect(isJtiBlocked("verified-jti")).resolves.toBe(true);

        expect(TokenBlocklistModel.exists).toHaveBeenCalledWith({
            jti: "verified-jti",
            expiresAt: { $gt: expect.any(Date) },
        });
    });

    it("ignores legacy tokens without jti", async () => {
        const token = jwt.sign({ userId: "507f1f77bcf86cd799439011" }, "secret", {
            expiresIn: "1h",
        });

        await addTokenToBlockList(token, "1h", "access");
        await expect(isTokenBlocked(token)).resolves.toBe(false);

        expect(TokenBlocklistModel.updateOne).not.toHaveBeenCalled();
        expect(TokenBlocklistModel.exists).not.toHaveBeenCalled();
    });
});
