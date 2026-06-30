import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { Permissions } from "../../../enums/permissions.enum";
import { TokenBlocklistModel } from "../../../models/token-blocklist.model";
import { hashRefreshToken } from "../../../utils/refresh-token";
import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { PermissionModel } from "../../../modules/system-management/models/permission.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { UserModel } from "../../../modules/system-management/models/user.model";

const env = validateEnv()!;
const runId = `auth_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";

const waitForAccessHistory = async (filter: Record<string, any>) => {
    for (let attempt = 0; attempt < 10; attempt++) {
        const history = await AccessHistoryModel.findOne(filter)
            .sort({ created_at: -1 })
            .lean();
        if (history) return history;
        await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return null;
};

type TestUserFixture = {
    username: string;
    roleName: string;
    permissionNames?: string[];
    grantAll?: boolean;
    status?: boolean;
};

const cleanupFixtures = async () => {
    const users = await UserModel.find({ username: new RegExp(`^${runId}`) })
        .select("_id")
        .lean();
    const userIds = users.map((user) => user._id);

    await Promise.all([
        TokenBlocklistModel.deleteMany({ userId: { $in: userIds } }),
        UserModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        RoleModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        PermissionModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        AccessHistoryModel.deleteMany({ username: new RegExp(`^${runId}`) }),
    ]);
};

const createApp = (): Express => {
    const app = express();
    bootstrapExpress(app);
    return app;
};

const createUserFixture = async ({
    username,
    roleName,
    permissionNames = [],
    grantAll = false,
    status = true,
}: TestUserFixture) => {
    const permissions = await Promise.all(
        permissionNames.map((name) =>
            PermissionModel.findOneAndUpdate(
                { name },
                {
                    $setOnInsert: {
                        name,
                        description: `${name} permission for Auth/RBAC E2E`,
                        status: true,
                    },
                },
                { new: true, upsert: true }
            )
        )
    );

    const role = await RoleModel.create({
        name: roleName,
        permissions: permissions.map((permission) => permission._id),
        grant_all: grantAll,
        status: true,
    });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await UserModel.create({
        username,
        password: hashedPassword,
        roles: [role._id],
        status,
        detail_user: {
            user_code: `${username}_code`,
            name: `${username} name`,
            gender: Gender.OTHER,
        },
    });

    return { user, role, permissions };
};

const login = async (app: Express, username: string) => {
    return request(app)
        .post("/api/auth/login")
        .send({ username, password })
        .expect(200);
};

beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(env.MONGO_DB_URI);
    }
});

beforeEach(async () => {
    await cleanupFixtures();
});

afterEach(async () => {
    await cleanupFixtures();
});

afterAll(async () => {
    await cleanupFixtures();
    await mongoose.disconnect();
});

describe("Auth/RBAC E2E", () => {
    it("logs in and returns /me data for an active user", async () => {
        const app = createApp();
        const username = `${runId}_login_user`;
        const roleName = `${runId}_login_role`;

        await createUserFixture({
            username,
            roleName,
            permissionNames: [Permissions.LIST_ALL_PERMISSIONS],
        });

        const loginResponse = await login(app, username);

        expect(loginResponse.body).toMatchObject({
            message: "Logged in successfully",
        });
        expect(loginResponse.body.accessToken).toEqual(expect.any(String));
        expect(loginResponse.body.refreshToken).toEqual(expect.any(String));
        expect(loginResponse.body.data).toMatchObject({
            username,
            grant_all: false,
            permissions: [Permissions.LIST_ALL_PERMISSIONS],
        });

        const meResponse = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .expect(200);

        expect(meResponse.body.data).toMatchObject({
            username,
            grant_all: false,
            roles: [roleName],
            permissions: [Permissions.LIST_ALL_PERMISSIONS],
        });
    });

    it("refreshes tokens and keeps RBAC claims usable by /me", async () => {
        const app = createApp();
        const username = `${runId}_refresh_user`;
        const roleName = `${runId}_refresh_role`;

        await createUserFixture({
            username,
            roleName,
            permissionNames: [Permissions.LIST_ALL_PERMISSIONS],
        });

        const loginResponse = await login(app, username);

        const refreshResponse = await request(app)
            .post("/api/auth/refresh-token")
            .send({ refreshToken: loginResponse.body.refreshToken })
            .expect(200);

        expect(refreshResponse.body).toMatchObject({
            message: "Token refreshed successfully",
            accessToken: expect.any(String),
            refreshToken: expect.any(String),
        });

        const refreshedUser = await UserModel.findOne({ username })
            .select("+refresh_token")
            .lean();
        expect(refreshedUser?.refresh_token).toBe(
            hashRefreshToken(refreshResponse.body.refreshToken)
        );
        expect(refreshedUser?.refresh_token).not.toBe(
            refreshResponse.body.refreshToken
        );

        const meResponse = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${refreshResponse.body.accessToken}`)
            .expect(200);

        expect(meResponse.body.data).toMatchObject({
            username,
            roles: [roleName],
            permissions: [Permissions.LIST_ALL_PERMISSIONS],
        });
    });

    it("logs out, revokes refresh token, and blocks the current access token", async () => {
        const app = createApp();
        const username = `${runId}_logout_user`;

        const { user } = await createUserFixture({
            username,
            roleName: `${runId}_logout_role`,
            permissionNames: [Permissions.LIST_ALL_PERMISSIONS],
        });

        const loginResponse = await login(app, username);

        await request(app)
            .post("/api/auth/logout")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .send({ refreshToken: loginResponse.body.refreshToken })
            .expect(205);

        await new Promise((resolve) => setTimeout(resolve, 50));
        const logoutHistory = await AccessHistoryModel.findOne({
            username,
            api: "/api/auth/logout",
        }).lean();
        expect(JSON.stringify(logoutHistory?.miscellany)).not.toContain(
            loginResponse.body.refreshToken
        );

        const updatedUser = await UserModel.findById(user._id)
            .select("+refresh_token")
            .lean();

        expect(updatedUser?.refresh_token).toBeNull();

        const meAfterLogout = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .expect(403);

        expect(meAfterLogout.body.message).toBe("Token đã hết hạn");
    });

    it("logs out and blocks the current access token even without a refresh token body", async () => {
        const app = createApp();
        const username = `${runId}_logout_no_refresh_user`;

        const { user } = await createUserFixture({
            username,
            roleName: `${runId}_logout_no_refresh_role`,
            permissionNames: [Permissions.LIST_ALL_PERMISSIONS],
        });

        const loginResponse = await login(app, username);

        await request(app)
            .post("/api/auth/logout")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .send({})
            .expect(205);

        const updatedUser = await UserModel.findById(user._id)
            .select("+refresh_token")
            .lean();

        expect(updatedUser?.refresh_token).toBeNull();

        const meAfterLogout = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .expect(403);

        expect(meAfterLogout.body.message).toBe("Token đã hết hạn");
    });

    it("logs out and blocks the current access token even when refresh token body is stale", async () => {
        const app = createApp();
        const username = `${runId}_logout_stale_refresh_user`;

        await createUserFixture({
            username,
            roleName: `${runId}_logout_stale_refresh_role`,
            permissionNames: [Permissions.LIST_ALL_PERMISSIONS],
        });

        const loginResponse = await login(app, username);

        await request(app)
            .post("/api/auth/logout")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .send({ refreshToken: "stale-or-malformed-refresh-token" })
            .expect(205);

        const meAfterLogout = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .expect(403);

        expect(meAfterLogout.body.message).toBe("Token đã hết hạn");
    });

    it("changes password, revokes the current session, and allows login with the new password", async () => {
        const app = createApp();
        const username = `${runId}_change_password_user`;
        const newPassword = "NewPassword123!";

        const { user } = await createUserFixture({
            username,
            roleName: `${runId}_change_password_role`,
            permissionNames: [Permissions.LIST_ALL_PERMISSIONS],
        });

        const loginResponse = await login(app, username);

        await request(app)
            .put("/api/auth/change-password")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .send({ oldPassword: password, newPassword })
            .expect(200);

        const updatedUser = await UserModel.findById(user._id)
            .select("+refresh_token")
            .lean();
        expect(updatedUser?.refresh_token).toBeNull();

        await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .expect(403);

        await request(app)
            .post("/api/auth/refresh-token")
            .send({ refreshToken: loginResponse.body.refreshToken })
            .expect(403);

        await request(app)
            .post("/api/auth/login")
            .send({ username, password })
            .expect(403);

        await request(app)
            .post("/api/auth/login")
            .send({ username, password: newPassword })
            .expect(200);
    });

    it("changes password and invalidates another active access token from the same user", async () => {
        const app = createApp();
        const username = `${runId}_change_password_all_sessions_user`;
        const newPassword = "NewPassword123!";

        await createUserFixture({
            username,
            roleName: `${runId}_change_password_all_sessions_role`,
            permissionNames: [Permissions.LIST_ALL_PERMISSIONS],
        });

        const firstLogin = await login(app, username);
        const secondLogin = await login(app, username);

        await request(app)
            .put("/api/auth/change-password")
            .set("Authorization", `Bearer ${firstLogin.body.accessToken}`)
            .send({ oldPassword: password, newPassword })
            .expect(200);

        const secondSessionResponse = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${secondLogin.body.accessToken}`)
            .expect(403);

        expect(secondSessionResponse.body.message).toBe("Token đã hết hạn");
    });

    it("denies a protected route when the user lacks required permission", async () => {
        const app = createApp();
        const username = `${runId}_denied_user`;

        await createUserFixture({
            username,
            roleName: `${runId}_denied_role`,
            permissionNames: [Permissions.GET_PERMISSION],
        });

        const loginResponse = await login(app, username);

        const response = await request(app)
            .get("/api/permissions")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .expect(403);

        expect(response.body).toMatchObject({
            success: false,
            message: "Ban không có quyền truy cập vào chức năng này",
        });
        const deniedHistory = await waitForAccessHistory({
            username,
            api: "/api/permissions",
            http_method: "GET",
        });
        expect(deniedHistory?.miscellany?.status).toBe(403);
    });

    it("bypasses permission checks for SuperAdmin grant_all users", async () => {
        const app = createApp();
        const username = `${runId}_super_admin`;

        await createUserFixture({
            username,
            roleName: `${runId}_super_admin_role`,
            grantAll: true,
        });

        const loginResponse = await login(app, username);

        expect(loginResponse.body.data).toMatchObject({
            username,
            grant_all: true,
        });

        const response = await request(app)
            .get("/api/permissions")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toEqual(expect.any(Array));
    });

    it("rejects stale SuperAdmin tokens after the account is deactivated", async () => {
        const app = createApp();
        const username = `${runId}_inactive_super_admin`;

        const { user } = await createUserFixture({
            username,
            roleName: `${runId}_inactive_super_admin_role`,
            grantAll: true,
        });

        const loginResponse = await login(app, username);
        await UserModel.findByIdAndUpdate(new Types.ObjectId(user._id), { status: false });

        const response = await request(app)
            .get("/api/permissions")
            .set("Authorization", `Bearer ${loginResponse.body.accessToken}`)
            .expect(403);

        expect(response.body.message).toBe("Người dùng chưa được kích hoạt");
    });

    it("rejects inactive users during login and authenticated access", async () => {
        const app = createApp();
        const inactiveUsername = `${runId}_inactive_user`;

        await createUserFixture({
            username: inactiveUsername,
            roleName: `${runId}_inactive_role`,
            permissionNames: [Permissions.LIST_ALL_PERMISSIONS],
            status: false,
        });

        const loginResponse = await request(app)
            .post("/api/auth/login")
            .send({ username: inactiveUsername, password })
            .expect(403);

        expect(loginResponse.body.message).toBe("Người dùng chưa được kích hoạt");

        const activeUsername = `${runId}_active_then_inactive_user`;
        const { user } = await createUserFixture({
            username: activeUsername,
            roleName: `${runId}_active_then_inactive_role`,
            permissionNames: [Permissions.LIST_ALL_PERMISSIONS],
            status: true,
        });

        const activeLogin = await login(app, activeUsername);
        await UserModel.findByIdAndUpdate(new Types.ObjectId(user._id), { status: false });

        const meResponse = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${activeLogin.body.accessToken}`)
            .expect(403);

        expect(meResponse.body.message).toBe("Người dùng chưa được kích hoạt");
    });
});
