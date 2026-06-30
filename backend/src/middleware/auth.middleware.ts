import jwt from "jsonwebtoken";
import { NextFunction, Request, Response } from "express";

import { getEnvConfig } from "../config/env.config";

import UnAuthenticatedError from "../errors/unauthenticated.error";
import ForbiddenError from "../errors/forbidden.error";

import { UserRepository } from "../modules/system-management/repositories/user.repository";

import { extractTokenFromHeader } from "../utils/util";
import { isJtiBlocked } from "../utils/token-cache";

const PASSWORD_RESET_ALLOWED_PATHS = new Set([
    "/api/auth/me",
    "/api/auth/logout",
    "/api/auth/change-password",
]);

const isPasswordResetAllowedPath = (req: Request) => {
    const path = (req.originalUrl || req.url || "").split("?")[0];
    return PASSWORD_RESET_ALLOWED_PATHS.has(path);
};

class AuthMiddleware {
    private readonly userRepository: UserRepository;

    constructor() {
        this.userRepository = new UserRepository();
    }

    public handle = async (req: Request, res: Response, next: NextFunction) => {
        const jwtconfig = getEnvConfig().jwtconfig;
        const token = extractTokenFromHeader(req);
        if (!token) {
            return next(
                new UnAuthenticatedError(
                    "Có lỗi xảy ra khi xác thực token. Bạn có quên Bearer không?"
                )
            );
        }

        try {
            const payload = jwt.verify(
                token as string,
                jwtconfig.accessSecret,
                { algorithms: ["HS256"] }
            ) as any;

            if (payload.jti && await isJtiBlocked(payload.jti)) {
                return next(new ForbiddenError("Token đã hết hạn"));
            }

            // Always re-check current user status/roles so stale SuperAdmin tokens cannot bypass revocation.
            const user = await this.userRepository.findExtendedUserById(
                payload.userId,
                false,
                true
            );

            if (!user) {
                return next(new ForbiddenError("Không tìm thấy người dùng"));
            }

            if (!user.status) {
                return next(
                    new ForbiddenError("Người dùng chưa được kích hoạt")
                );
            }

            const currentTokenVersion = user.token_version ?? 0;
            if ((payload.tokenVersion ?? 0) !== currentTokenVersion) {
                return next(new ForbiddenError("Token đã hết hạn"));
            }

            const roles = user.roles.map((role) => role.name);
            const grantAll = user.roles.some((role) => role.grant_all);

            req.userData = {
                userId: payload?.userId,
                username: user.username,
                detail_user: user.detail_user,
                roles,
                grant_all: grantAll,
                permissions: grantAll ? undefined : new Set(
                    user.roles.flatMap((role) =>
                        role.permissions.map((permission) => permission.name)
                    )
                ),
                password_reset_required: user.password_reset_required === true,
            };

            if (
                req.userData.password_reset_required &&
                !isPasswordResetAllowedPath(req)
            ) {
                return next(new ForbiddenError("Ban can doi mat khau truoc khi tiep tuc"));
            }

            next();
        } catch (err: any) {
            if (err.name === 'TokenExpiredError') {
                return next(new UnAuthenticatedError("TokenExpired"));
            }
            next(new UnAuthenticatedError("Có lỗi xảy ra khi xác thực token"));
        }
    };
}

export default new AuthMiddleware().handle;
