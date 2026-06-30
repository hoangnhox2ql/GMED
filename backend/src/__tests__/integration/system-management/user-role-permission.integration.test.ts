import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { Permissions } from "../../../enums/permissions.enum";
import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { PermissionModel } from "../../../modules/system-management/models/permission.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { UserModel } from "../../../modules/system-management/models/user.model";

const env = validateEnv()!;
const runId = `urp_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const managedPermissionNames = [Permissions.EDIT_SAMPLE];

let managedPermissionBackups: any[] = [];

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

const cleanupFixtures = async () => {
    await Promise.all([
        UserModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        RoleModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        PermissionModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        AccessHistoryModel.deleteMany({ username: new RegExp(`^${runId}`) }),
    ]);
};

const backupManagedPermissions = async () => {
    managedPermissionBackups = await PermissionModel.find({
        name: { $in: managedPermissionNames },
    })
        .lean()
        .then((permissions) => permissions.map((permission) => ({ ...permission })));
    await PermissionModel.deleteMany({ name: { $in: managedPermissionNames } });
};

const restoreManagedPermissions = async () => {
    await PermissionModel.deleteMany({ name: { $in: managedPermissionNames } });
    if (managedPermissionBackups.length > 0) {
        await PermissionModel.collection.insertMany(managedPermissionBackups);
        managedPermissionBackups = [];
    }
};

const createApp = (): Express => {
    const app = express();
    bootstrapExpress(app);
    return app;
};

const createSuperAdmin = async (nameSuffix = "admin") => {
    const role = await RoleModel.create({
        name: `${runId}_${nameSuffix}_role`,
        grant_all: true,
        status: true,
        description: "E2E SuperAdmin role",
    });

    const user = await UserModel.create({
        username: `${runId}_${nameSuffix}`,
        password: await bcrypt.hash(password, 10),
        roles: [role._id],
        status: true,
        detail_user: {
            user_code: `${runId}_${nameSuffix}_code`,
            name: `${runId} ${nameSuffix}`,
            gender: Gender.OTHER,
        },
    });

    return { user, role };
};

const login = async (app: Express, username: string) => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ username, password })
        .expect(200);

    return response.body.accessToken as string;
};

beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(env.MONGO_DB_URI);
    }
});

beforeEach(async () => {
    await cleanupFixtures();
    await backupManagedPermissions();
});

afterEach(async () => {
    await cleanupFixtures();
    await restoreManagedPermissions();
});

afterAll(async () => {
    await cleanupFixtures();
    await restoreManagedPermissions();
    await mongoose.disconnect();
});

describe("User/Role/Permission management E2E", () => {
    it("supports Permission CRUD through protected API routes", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("permission_admin");
        const token = await login(app, admin.username);
        const permissionName = Permissions.EDIT_SAMPLE;

        const createResponse = await request(app)
            .post("/api/permissions")
            .set("Authorization", `Bearer ${token}`)
            .send({
                name: permissionName,
                description: "Initial permission description",
            })
            .expect(201);

        const permissionId = createResponse.body.data._id;
        expect(createResponse.body).toMatchObject({
            success: true,
            message: "Tạo quyền thành công",
            data: {
                name: permissionName,
                description: "Initial permission description",
            },
        });

        const listResponse = await request(app)
            .get("/api/permissions")
            .query({ search: permissionName })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(listResponse.body.success).toBe(true);
        expect(listResponse.body.data.some((item: any) => item.name === permissionName)).toBe(true);

        const getResponse = await request(app)
            .get(`/api/permissions/${permissionId}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(getResponse.body.data).toMatchObject({
            _id: permissionId,
            name: permissionName,
        });

        await request(app)
            .put(`/api/permissions/${permissionId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ description: "Updated permission description" })
            .expect(200)
            .expect((res) => {
                expect(res.body.data.description).toBe("Updated permission description");
            });

        await request(app)
            .put(`/api/permissions/${permissionId}/change-status`)
            .set("Authorization", `Bearer ${token}`)
            .send({ status: false })
            .expect(200)
            .expect((res) => {
                expect(res.body.data.status).toBe(false);
            });
    });

    it("supports Role CRUD through protected API routes", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("role_admin");
        const token = await login(app, admin.username);
        const permission = await PermissionModel.create({
            name: `${runId}_role_permission`,
            description: "Permission used by role CRUD test",
            status: true,
        });
        const roleName = `${runId}_role_crud`;

        const createResponse = await request(app)
            .post("/api/roles")
            .set("Authorization", `Bearer ${token}`)
            .send({
                name: roleName,
                description: "Initial role description",
                grant_all: false,
            })
            .expect(201);

        const roleId = createResponse.body.data._id;
        expect(createResponse.body).toMatchObject({
            success: true,
            message: "Tạo vai trò thành công",
            data: {
                name: roleName,
                grant_all: false,
            },
        });

        const listResponse = await request(app)
            .get("/api/roles")
            .query({ search: roleName })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(listResponse.body.success).toBe(true);
        expect(listResponse.body.data.some((item: any) => item.name === roleName)).toBe(true);

        const getResponse = await request(app)
            .get(`/api/roles/${roleId}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(getResponse.body.data).toMatchObject({
            _id: roleId,
            name: roleName,
        });

        await request(app)
            .put(`/api/roles/${roleId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                description: "Updated role description",
                permissions: [permission._id.toString()],
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.data.description).toBe("Updated role description");
                expect(res.body.data.permissions.map((id: string) => id.toString())).toContain(permission._id.toString());
            });

        await request(app)
            .put(`/api/roles/${roleId}/change-status`)
            .set("Authorization", `Bearer ${token}`)
            .send({ status: false })
            .expect(200)
            .expect((res) => {
                expect(res.body.data.status).toBe(false);
            });
    });

    it("supports User CRUD and status changes through protected API routes", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("user_admin");
        const token = await login(app, admin.username);
        const role = await RoleModel.create({
            name: `${runId}_user_crud_role`,
            grant_all: false,
            status: true,
        });
        const updatedRole = await RoleModel.create({
            name: `${runId}_user_crud_updated_role`,
            grant_all: false,
            status: true,
        });
        const username = `${runId}_managed_user`;
        const userCode = `${runId}_managed_user_code`;

        const createResponse = await request(app)
            .post("/api/users")
            .set("Authorization", `Bearer ${token}`)
            .send({
                username,
                password,
                roles: [role._id.toString()],
                detail_user: {
                    user_code: userCode,
                    name: "Managed User",
                    gender: Gender.OTHER,
                },
            })
            .expect(201);

        const userId = createResponse.body.data._id;
        expect(createResponse.body).toMatchObject({
            success: true,
            message: "User created successfully",
            data: {
                username,
                detail_user: {
                    user_code: userCode,
                    name: "Managed User",
                },
            },
        });
        expect(createResponse.body.data.password).toBeUndefined();
        const createUserHistory = await waitForAccessHistory({
            username: admin.username,
            api: "/api/users",
            http_method: "POST",
        });
        expect(createUserHistory?.miscellany?.request_body).toEqual({ redacted: true });

        const listResponse = await request(app)
            .get("/api/users")
            .query({ search: username })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(listResponse.body.success).toBe(true);
        expect(listResponse.body.data.some((item: any) => item.username === username)).toBe(true);

        const getResponse = await request(app)
            .get(`/api/users/${userId}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(getResponse.body.data).toMatchObject({
            _id: userId,
            username,
            detail_user: {
                user_code: userCode,
            },
        });

        const managedToken = await login(app, username);
        await request(app)
            .put(`/api/users/${userId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                password: "NewPassword123!",
            })
            .expect(200);

        await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${managedToken}`)
            .expect(403);

        await request(app)
            .put(`/api/users/${userId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                roles: [updatedRole._id.toString()],
                detail_user: {
                    name: "Managed User Updated",
                    address: "Updated Address",
                },
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.data.detail_user.name).toBe("Managed User Updated");
                expect(res.body.data.detail_user.address).toBe("Updated Address");
            });
        const userAfterRoleUpdate = await UserModel.findById(userId).lean();
        expect(userAfterRoleUpdate?.roles.map((id) => id.toString())).toEqual([
            updatedRole._id.toString(),
        ]);

        await request(app)
            .put(`/api/users/${userId}/change-status`)
            .set("Authorization", `Bearer ${token}`)
            .send({ status: false })
            .expect(200)
            .expect((res) => {
                expect(res.body.data.status).toBe(false);
            });
    });

    it("prevents a user from locking their own account", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("self_lock_admin");
        const token = await login(app, admin.username);

        const response = await request(app)
            .put(`/api/users/${admin._id.toString()}/change-status`)
            .set("Authorization", `Bearer ${token}`)
            .send({ status: false })
            .expect(403);

        expect(response.body.message).toBe("Bạn không thể tự khóa trạng thái của chính mình!");
    });

    it("rejects duplicate user_code values", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("unique_user_code_admin");
        const token = await login(app, admin.username);
        const role = await RoleModel.create({
            name: `${runId}_unique_user_code_role`,
            grant_all: false,
            status: true,
        });
        const duplicateUserCode = `${runId}_duplicate_code`;

        const createPayload = (username: string) => ({
            username,
            password,
            roles: [role._id.toString()],
            detail_user: {
                user_code: duplicateUserCode,
                name: username,
                gender: Gender.OTHER,
            },
        });

        await request(app)
            .post("/api/users")
            .set("Authorization", `Bearer ${token}`)
            .send(createPayload(`${runId}_duplicate_code_user_1`))
            .expect(201);

        const duplicateResponse = await request(app)
            .post("/api/users")
            .set("Authorization", `Bearer ${token}`)
            .send(createPayload(`${runId}_duplicate_code_user_2`))
            .expect(409);

        expect(duplicateResponse.body.message).toContain("đã tồn tại");
    });

    it("exports users without password data", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("export_admin");
        const token = await login(app, admin.username);

        const response = await request(app)
            .get("/api/users/export-csv")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(response.text).toContain("Tên tài khoản");
        expect(response.text).not.toContain("Mật khẩu");
        expect(response.text).not.toMatch(/\$2[aby]\$/);
    });
});
