import crypto from "crypto";
import { NextFunction, Request, Response } from "express";

import { getEnvConfig } from "../../../config/env.config";
import NotFoundError from "../../../errors/not-found.error";
import UnauthenticatedError from "../../../errors/unauthenticated.error";
import { sanitizeAccessHistoryApi } from "../../system-management/utils/access-history-redaction.util";
import { HisReplayNonceRepository } from "../repositories/his-replay-nonce.repository";

const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
const NONCE_TTL_MS = 10 * 60 * 1000;
const NONCE_PATTERN = /^[A-Za-z0-9_.:-]{8,128}$/;

const getHeader = (req: Request, name: string) => {
    const value = req.headers[name.toLowerCase()];
    return Array.isArray(value) ? value[0] : value;
};

export const sha256Hex = (value: Buffer | string) =>
    crypto.createHash("sha256").update(value).digest("hex");

export const buildHisCanonicalString = (input: {
    method: string;
    path: string;
    timestamp: string;
    nonce: string;
    bodyHash: string;
}) =>
    [
        input.method.toUpperCase(),
        input.path,
        input.timestamp,
        input.nonce,
        input.bodyHash,
    ].join("\n");

export const signHisCanonicalString = (secret: string, canonical: string) =>
    crypto.createHmac("sha256", secret).update(canonical).digest("hex");

export const requireHisMockEnabled = (
    _req: Request,
    _res: Response,
    next: NextFunction
) => {
    if (!getEnvConfig().his.mockEnabled) {
        return next(new NotFoundError("Khong tim thay yeu cau"));
    }
    return next();
};

class HisAuthMiddleware {
    private readonly nonceRepository: HisReplayNonceRepository;

    constructor() {
        this.nonceRepository = new HisReplayNonceRepository();
    }

    public handle = async (req: Request, _res: Response, next: NextFunction) => {
        try {
            const env = getEnvConfig();
            const configuredClientId = env.his.hmacClientId;
            const secret = env.his.hmacSecret;

            if (!configuredClientId || !secret) {
                throw new UnauthenticatedError("HIS auth chua duoc cau hinh");
            }

            const clientId = getHeader(req, "x-his-client-id");
            const timestamp = getHeader(req, "x-his-timestamp");
            const nonce = getHeader(req, "x-his-nonce");
            const signature = getHeader(req, "x-his-signature");

            if (!clientId || !timestamp || !nonce || !signature) {
                throw new UnauthenticatedError("Thieu thong tin xac thuc HIS");
            }

            if (clientId !== configuredClientId) {
                throw new UnauthenticatedError("HIS client khong hop le");
            }

            if (!NONCE_PATTERN.test(nonce)) {
                throw new UnauthenticatedError("HIS nonce khong hop le");
            }

            const timestampMs = Date.parse(timestamp);
            if (
                Number.isNaN(timestampMs) ||
                Math.abs(Date.now() - timestampMs) > MAX_CLOCK_SKEW_MS
            ) {
                throw new UnauthenticatedError("HIS timestamp khong hop le");
            }

            const bodyHash = sha256Hex(req.rawBody ?? Buffer.alloc(0));
            const path = sanitizeAccessHistoryApi(req.originalUrl || req.url);
            const canonical = buildHisCanonicalString({
                method: req.method,
                path,
                timestamp,
                nonce,
                bodyHash,
            });
            const expectedSignature = signHisCanonicalString(secret, canonical);

            const provided = Buffer.from(signature, "hex");
            const expected = Buffer.from(expectedSignature, "hex");
            if (
                provided.length !== expected.length ||
                !crypto.timingSafeEqual(provided, expected)
            ) {
                throw new UnauthenticatedError("Chu ky HIS khong hop le");
            }

            try {
                await this.nonceRepository.create(
                    clientId,
                    nonce,
                    new Date(Date.now() + NONCE_TTL_MS)
                );
            } catch (error: any) {
                if (error?.code === 11000) {
                    throw new UnauthenticatedError("HIS nonce da duoc su dung");
                }
                throw error;
            }

            req.hisData = {
                client_id: clientId,
            };

            next();
        } catch (error) {
            next(error);
        }
    };
}

export default new HisAuthMiddleware().handle;
