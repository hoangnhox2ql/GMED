import ms from "ms";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";

import { TokenBlocklistModel } from "../models/token-blocklist.model";

type JwtPayloadWithId = jwt.JwtPayload & {
    jti?: string;
    userId?: string;
};

const getTokenPayload = (token: string): JwtPayloadWithId | null => {
    const decoded = jwt.decode(token);
    if (!decoded || typeof decoded === "string") {
        return null;
    }
    return decoded as JwtPayloadWithId;
};

const getExpiresAt = (payload: JwtPayloadWithId | null, tokenExp: string) => {
    if (payload?.exp) {
        return new Date(payload.exp * 1000);
    }
    return new Date(Date.now() + ms(tokenExp));
};

export const addTokenToBlockList = async (
    token: string,
    tokenExp: string,
    tokenType: "access" | "refresh" = "access"
) => {
    const payload = getTokenPayload(token);
    if (!payload?.jti) {
        return;
    }

    await TokenBlocklistModel.updateOne(
        { jti: payload.jti },
        {
            $setOnInsert: {
                jti: payload.jti,
                tokenType,
                userId:
                    payload.userId && Types.ObjectId.isValid(payload.userId)
                        ? new Types.ObjectId(payload.userId)
                        : undefined,
                expiresAt: getExpiresAt(payload, tokenExp),
            },
        },
        { upsert: true }
    );
};

export const isTokenBlocked = async (token: string) => {
    const payload = getTokenPayload(token);
    if (!payload?.jti) {
        return false;
    }

    return isJtiBlocked(payload.jti);
};

export const isJtiBlocked = async (jti: string) => {
    const blockedToken = await TokenBlocklistModel.exists({
        jti,
        expiresAt: { $gt: new Date() },
    });

    return Boolean(blockedToken);
};
