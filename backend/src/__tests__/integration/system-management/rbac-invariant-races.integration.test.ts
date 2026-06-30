import mongoose from "mongoose";

import { validateEnv } from "../../../config/env.config";
import { PermissionService } from "../../../modules/system-management/services/permission.service";
import { RoleService } from "../../../modules/system-management/services/role.service";
import { UserService } from "../../../modules/system-management/services/user.service";
import { PermissionModel } from "../../../modules/system-management/models/permission.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { UserModel } from "../../../modules/system-management/models/user.model";
import { Permissions } from "../../../enums/permissions.enum";
import { ADMIN_CRITICAL_PERMISSIONS } from "../../../modules/system-management/constants/admin-permissions.constant";
import { Gender } from "../../../enums/gender.enum";

const env = validateEnv()!;
const ADMIN_NAMES = [...ADMIN_CRITICAL_PERMISSIONS] as unknown as string[];

describe("RBAC invariant races", () => {
    beforeAll(async () => {
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(env.MONGO_DB_URI);
        }
    });

    afterAll(async () => {
        await mongoose.disconnect();
    });

    describe("last active admin-critical permission", () => {
        const service = new PermissionService();
        const actorId = new mongoose.Types.ObjectId().toString();
        let permA: any;
        let permB: any;

        beforeEach(async () => {
            await PermissionModel.deleteMany({ name: { $in: ADMIN_NAMES } });
            // No active grant-all role -> no active grant-all user -> the
            // permission guard engages instead of early-returning.
            await RoleModel.deleteMany({ grant_all: true });
            permA = await PermissionModel.create({
                name: Permissions.ADD_USER,
                description: "A",
                status: true,
            });
            permB = await PermissionModel.create({
                name: Permissions.EDIT_USER,
                description: "B",
                status: true,
            });
        });

        afterEach(async () => {
            await PermissionModel.deleteMany({ name: { $in: ADMIN_NAMES } });
        });

        it("allows only one of two concurrent deactivations of the last two admin permissions", async () => {
            const results = await Promise.allSettled([
                service.changePermissionStatus(actorId, permA._id.toString(), false),
                service.changePermissionStatus(actorId, permB._id.toString(), false),
            ]);

            const fulfilled = results.filter((r) => r.status === "fulfilled").length;
            const rejected = results.filter((r) => r.status === "rejected").length;

            expect(fulfilled).toBe(1);
            expect(rejected).toBe(1);

            const stillActive = await PermissionModel.countDocuments({
                name: { $in: ADMIN_NAMES },
                status: true,
            });
            expect(stillActive).toBeGreaterThanOrEqual(1);
        });
    });

    describe("last active super-admin role", () => {
        const service = new RoleService();
        const actorId = new mongoose.Types.ObjectId().toString();
        const superActor = { grantAll: true } as any;
        let roleA: any;
        let roleB: any;

        beforeEach(async () => {
            await UserModel.deleteMany({ username: /^rbacrace_/ });
            await RoleModel.deleteMany({ name: /^rbacrace_/ });
            roleA = await RoleModel.create({
                name: `rbacrace_roleA`,
                grant_all: true,
                status: true,
                permissions: [],
            });
            roleB = await RoleModel.create({
                name: `rbacrace_roleB`,
                grant_all: true,
                status: true,
                permissions: [],
            });
            await UserModel.create({
                username: `rbacrace_admin`,
                password: "x",
                status: true,
                roles: [roleA._id, roleB._id],
                detail_user: {
                    user_code: `rbacrace_code`,
                    name: "Race Admin",
                    gender: Gender.OTHER,
                },
            });
        });

        afterEach(async () => {
            await UserModel.deleteMany({ username: /^rbacrace_/ });
            await RoleModel.deleteMany({ name: /^rbacrace_/ });
        });

        it("allows only one of two concurrent deactivations of the last two grant-all roles", async () => {
            const results = await Promise.allSettled([
                service.changeRoleStatus(actorId, roleA._id.toString(), false, superActor),
                service.changeRoleStatus(actorId, roleB._id.toString(), false, superActor),
            ]);

            const fulfilled = results.filter((r) => r.status === "fulfilled").length;
            const rejected = results.filter((r) => r.status === "rejected").length;

            expect(fulfilled).toBe(1);
            expect(rejected).toBe(1);

            const stillActive = await RoleModel.countDocuments({
                name: /^rbacrace_/,
                grant_all: true,
                status: true,
            });
            expect(stillActive).toBeGreaterThanOrEqual(1);
        });
    });

    describe("last active admin user", () => {
        const service = new UserService();
        const actor = { userId: new mongoose.Types.ObjectId().toString() } as any;
        let user1: any;
        let user2: any;

        beforeEach(async () => {
            // Remove other grant-all roles so no other user counts as an admin.
            await RoleModel.deleteMany({ grant_all: true });
            await UserModel.deleteMany({ username: /^rbacuser_/ });
            const adminRole = await RoleModel.create({
                name: "rbacuser_role",
                grant_all: true,
                status: true,
                permissions: [],
            });
            user1 = await UserModel.create({
                username: "rbacuser_1",
                password: "x",
                status: true,
                roles: [adminRole._id],
                detail_user: {
                    user_code: "rbacuser_c1",
                    name: "U1",
                    gender: Gender.OTHER,
                },
            });
            user2 = await UserModel.create({
                username: "rbacuser_2",
                password: "x",
                status: true,
                roles: [adminRole._id],
                detail_user: {
                    user_code: "rbacuser_c2",
                    name: "U2",
                    gender: Gender.OTHER,
                },
            });
        });

        afterEach(async () => {
            await UserModel.deleteMany({ username: /^rbacuser_/ });
            await RoleModel.deleteMany({ name: /^rbacuser_/ });
        });

        it("allows only one of two concurrent deactivations of the last two admin users", async () => {
            const results = await Promise.allSettled([
                service.changeUserStatus(actor, user1._id.toString(), false),
                service.changeUserStatus(actor, user2._id.toString(), false),
            ]);

            const fulfilled = results.filter((r) => r.status === "fulfilled").length;
            const rejected = results.filter((r) => r.status === "rejected").length;

            expect(fulfilled).toBe(1);
            expect(rejected).toBe(1);

            const stillActive = await UserModel.countDocuments({
                username: /^rbacuser_/,
                status: true,
            });
            expect(stillActive).toBeGreaterThanOrEqual(1);
        });
    });
});
