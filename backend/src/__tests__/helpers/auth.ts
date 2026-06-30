import bcrypt from "bcryptjs";
import { Express } from "express";
import request from "supertest";

import { Gender } from "../../enums/gender.enum";
import { PermissionModel } from "../../modules/system-management/models/permission.model";
import { RoleModel } from "../../modules/system-management/models/role.model";
import { UserModel } from "../../modules/system-management/models/user.model";

export const testPassword = "Password123!";

export type TestUserFixture = {
    runId: string;
    username?: string;
    roleName?: string;
    permissionNames?: string[];
    grantAll?: boolean;
    status?: boolean;
    password?: string;
};

export const createUserWithPermissions = async ({
    runId,
    username = `${runId}_user`,
    roleName = `${runId}_role`,
    permissionNames = [],
    grantAll = false,
    status = true,
    password = testPassword,
}: TestUserFixture) => {
    const permissions = await Promise.all(
        permissionNames.map((name) =>
            PermissionModel.findOneAndUpdate(
                { name },
                {
                    $setOnInsert: {
                        name,
                        description: `${name} permission for tests`,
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

    const user = await UserModel.create({
        username,
        password: await bcrypt.hash(password, 10),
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

export const createSuperAdmin = async (
    runId: string,
    nameSuffix = "admin",
    password = testPassword
) =>
    createUserWithPermissions({
        runId,
        username: `${runId}_${nameSuffix}`,
        roleName: `${runId}_${nameSuffix}_role`,
        grantAll: true,
        password,
    });

export const login = async (
    app: Express,
    username: string,
    password = testPassword
) => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ username, password })
        .expect(200);

    return response.body.accessToken as string;
};
