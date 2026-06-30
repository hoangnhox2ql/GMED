import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { randomUUID } from "crypto";

import { getEnvConfig } from "../config/env.config";

import BadRequestError from "../errors/bad-request.error";
import ForbiddenError from "../errors/forbidden.error";
import NotFoundError from "../errors/not-found.error";

import { UserRepository } from "../modules/system-management/repositories/user.repository";

import { signJwt } from "../utils/jwt";
import { hashRefreshToken } from "../utils/refresh-token";
import { addTokenToBlockList, isTokenBlocked } from "../utils/token-cache";
import UnauthenticatedError from "../errors/unauthenticated.error";
import HttpException from "../errors/http-exception.error";
import { dot } from 'dot-object';

export class AuthService {
    private readonly userRepository: UserRepository;
    private readonly accessSecret: string;
    private readonly accessExpiration: string;
    private readonly refreshAccessSecret: string;
    private readonly refreshAccessExpiration: string;

    constructor() {
        this.userRepository = new UserRepository();
        const envConfig = getEnvConfig().jwtconfig;
        this.accessSecret = envConfig.accessSecret;
        this.accessExpiration = envConfig.accessExpiration;
        this.refreshAccessSecret = envConfig.refreshAccessSecret;
        this.refreshAccessExpiration = envConfig.refreshAccessExpiration;
    }

    private generateTokens(
        userId: string | Types.ObjectId,
        username: string,
        roles: string[],
        grantAll: boolean,
        tokenVersion = 0
    ) {
        const basePayload = {
            userId: userId.toString(),
            username,
            roles,
            grantAll,
            tokenVersion,
        };
        const accessToken = signJwt({
            ...basePayload,
            jti: randomUUID(),
        }, this.accessSecret, {
            expiresIn: this.accessExpiration,
        });

        const refreshToken = signJwt({
            ...basePayload,
            jti: randomUUID(),
        }, this.refreshAccessSecret, {
            expiresIn: this.refreshAccessExpiration,
        });

        return { accessToken, refreshToken };
    }

    refreshToken = async (refreshToken: string) => {
        try {
            const payload = jwt.verify(refreshToken, this.refreshAccessSecret, {
                algorithms: ["HS256"],
            }) as any;

            if (!payload?.userId || !Types.ObjectId.isValid(payload.userId)) {
                throw new ForbiddenError("Refresh token has been revoked");
            }

            if (await isTokenBlocked(refreshToken)) {
                throw new ForbiddenError("Refresh token has been revoked");
            }

            const user = await this.userRepository.findUserForRefresh(
                payload.userId
            );

            if (!user || !user.status) {
                throw new ForbiddenError("Refresh token has been revoked");
            }

            // Token issued before the latest revocation/rotation generation.
            if ((payload.tokenVersion ?? 0) !== (user.token_version ?? 0)) {
                throw new ForbiddenError("Refresh token has been revoked");
            }

            const presentedHash = hashRefreshToken(refreshToken);

            // Reuse detection: a structurally valid refresh token whose hash is
            // not the currently-stored one was already rotated or stolen. Revoke
            // every session for this user (RFC 6819 refresh-token rotation).
            if (!user.refresh_token || user.refresh_token !== presentedHash) {
                await this.userRepository.revokeUserSessions(payload.userId);
                await addTokenToBlockList(
                    refreshToken,
                    this.refreshAccessExpiration,
                    "refresh"
                );
                throw new ForbiddenError("Refresh token reuse detected");
            }

            if (user.password_reset_required === true) {
                throw new ForbiddenError("Password reset is required");
            }

            const { accessToken, refreshToken: newRefreshToken } =
                this.generateTokens(
                    user._id,
                    user.username,
                    user.roles.map((r) => (r as any).name),
                    user.roles.some((r) => (r as any).grant_all),
                    user.token_version ?? 0
                );

            // Atomic rotation: only succeeds while the stored hash is still the
            // one we just verified, so concurrent refreshes cannot double-spend.
            const rotated = await this.userRepository.rotateRefreshTokenHash(
                payload.userId,
                presentedHash,
                hashRefreshToken(newRefreshToken)
            );

            if (!rotated) {
                throw new ForbiddenError("Refresh token has been revoked");
            }

            // Invalidate the just-consumed refresh token so it cannot be replayed.
            await addTokenToBlockList(
                refreshToken,
                this.refreshAccessExpiration,
                "refresh"
            );

            return { accessToken, newRefreshToken };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new UnauthenticatedError(
                "Something went wrong when verifying token"
            );
        }
    };

    login = async (username: string, password: string) => {
        const user = await this.userRepository.findExtendedUserByUsername(
            username,
            true,
            true
        );

        if (!user) {
            throw new ForbiddenError("Tài khoản hoặc mật khẩu không chính xác");
        }

        if (!user.status) {
            throw new ForbiddenError("Người dùng chưa được kích hoạt");
        }

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            throw new ForbiddenError("Tài khoản hoặc mật khẩu không chính xác");
        }

        const roles = user.roles.map((role) => role.name);
        const grantAll = user.roles.some((role) => role.grant_all);

        const { accessToken, refreshToken } = this.generateTokens(
            user._id,
            user.username,
            roles,
            grantAll,
            user.token_version ?? 0
        );
        await this.userRepository.updateUserRefreshToken(
            user._id.toString(),
            hashRefreshToken(refreshToken)
        );

        return {
            userData: {
                _id: user._id,
                username: user.username,
                detail_user: user.detail_user,
                grant_all: user.roles.some((role) => role.grant_all),
                password_reset_required: user.password_reset_required === true,
                permissions: Array.from(
                    new Set(
                        user.roles.flatMap((role) =>
                            role.permissions.map((perm) => perm.name)
                        )
                    )
                ),
            },
            accessToken,
            refreshToken,
        };
    };

    logout = async (
        userId: string,
        accessToken: string,
        refreshToken?: string | null
    ) => {
        if (refreshToken) {
            try {
                const payload = jwt.verify(refreshToken, this.refreshAccessSecret, {
                algorithms: ["HS256"],
            }) as any;

                if (payload.userId === userId) {
                    await addTokenToBlockList(
                        refreshToken,
                        this.refreshAccessExpiration,
                        "refresh"
                    );
                }
            } catch {
                // Logout should still revoke the current access token even if the optional refresh token is stale.
            }
        }

        try {
            await this.userRepository.updateUserRefreshToken(userId, null);
            await addTokenToBlockList(
                accessToken,
                this.accessExpiration,
                "access"
            );
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new UnauthenticatedError(
                "Có lỗi xảy ra khi xác thực token"
            );
        }
    };

    changePassword = async (
        userId: any,
        oldPassword: string,
        newPassword: string,
        accessToken?: string
    ) => {
        const user = await this.userRepository.findUserWithPasswordById(userId);

        if (!user) {
            throw new NotFoundError("Người dùng không tồn tại");
        }

        const match = await bcrypt.compare(oldPassword, user.password);

        if (!match) {
            throw new BadRequestError("Mật khẩu cũ không chính xác");
        }

        // Generate a new hashed password
        const salt = await bcrypt.genSalt(10);
        const hashPassword = await bcrypt.hash(newPassword, salt);

        await this.userRepository.updateById(userId, {
            password: hashPassword,
            password_reset_required: false,
            updated_by: userId,
        });
        await this.userRepository.revokeUserSessions(userId);

        if (accessToken) {
            await addTokenToBlockList(
                accessToken,
                this.accessExpiration,
                "access"
            );
        }

        return true;
    };

    checkPassword = async (userId: any, password: string) => {
        const user = await this.userRepository.findUserWithPasswordById(userId);

        if (!user) {
            throw new NotFoundError("Người dùng không tồn tại");
        }

        const match = await bcrypt.compare(password, user.password);

        if (!match) {
            throw new BadRequestError("Mật khẩu không chính xác");
        }
    };

    changeAvatar = async (userId: any, avatar: string) => {
        await this.userRepository.updateById(userId, {
            "detail_user.avatar": avatar,
            updated_by: userId,
        });
    };

    updateProfile = async (userId: string, updateData: any) => {
        try {
            const updatedUser = await this.userRepository.update(
                { _id: userId },
                {
                    $set: {
                        ...dot(updateData),
                        updated_by: userId
                    }
                }
            );

            if (!updatedUser) {
                throw new NotFoundError("Không tìm thấy người dùng");
            }

            return updatedUser;
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new BadRequestError("Có lỗi xảy ra khi cập nhật thông tin");
        }
    };
}
