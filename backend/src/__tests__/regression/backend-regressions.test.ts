import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import { validateEnv } from "../../config/env.config";
import { Gender } from "../../enums/gender.enum";
import { PermissionModel } from "../../modules/system-management/models/permission.model";
import { RoleModel } from "../../modules/system-management/models/role.model";
import { UserModel } from "../../modules/system-management/models/user.model";
import { UpdateSystemConfigSchema } from "../../modules/system-management/validations/system-config.validation";
import { SequenceModel } from "../../models/sequence.model";
import { AuthService } from "../../services/auth.service";
import { signJwt } from "../../utils/jwt";
import { hashRefreshToken } from "../../utils/refresh-token";
import { buildSearchFilter, escapeRegExp } from "../../utils/util";

const env = validateEnv()!;
const runId = `jest_${Date.now()}_${Math.random().toString(36).slice(2)}`;

const cleanupFixtures = async () => {
    await Promise.all([
        UserModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        RoleModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        PermissionModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        SequenceModel.deleteMany({ seqId: new RegExp(`^${runId}`) }),
    ]);
};

beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(env.MONGO_DB_URI);
    }
});

afterEach(async () => {
    await cleanupFixtures();
});

afterAll(async () => {
    await cleanupFixtures();
    await mongoose.disconnect();
});

describe("backend regression coverage", () => {
    it("increments a new sequence atomically under concurrent calls", async () => {
        const seqId = `${runId}_atomic_sequence`;

        const numbers = await Promise.all(
            Array.from({ length: 20 }, () =>
                SequenceModel.incrementSequence(seqId, "ticketId")
            )
        );

        expect(new Set(numbers).size).toBe(numbers.length);
        expect([...numbers].sort((a, b) => a - b)).toEqual(
            Array.from({ length: 20 }, (_, index) => index + 1)
        );

        const sequenceDocs = await SequenceModel.find({ seqId }).lean();
        expect(sequenceDocs).toHaveLength(1);
        expect((sequenceDocs[0] as any).seq_ticketId).toBe(20);
    });

    it("refreshes access tokens with populated roles and grantAll from the database", async () => {
        const permission = await PermissionModel.create({
            name: `${runId}_manage_system_config`,
            description: "Regression permission",
            status: true,
        });

        const role = await RoleModel.create({
            name: `${runId}_admin`,
            permissions: [permission._id],
            grant_all: true,
            status: true,
        });

        const user = await UserModel.create({
            username: `${runId}_user`,
            password: "not-used-by-refresh-token",
            roles: [role._id],
            status: true,
            detail_user: {
                user_code: `${runId}_user_code`,
                name: "Regression User",
                gender: Gender.OTHER,
            },
        });

        const refreshToken = signJwt(
            { userId: user._id.toString(), username: `${runId}_user` },
            env.jwtconfig.refreshAccessSecret,
            { expiresIn: env.jwtconfig.refreshAccessExpiration }
        );
        await UserModel.findByIdAndUpdate(user._id, {
            refresh_token: hashRefreshToken(refreshToken),
        });

        const { accessToken } = await new AuthService().refreshToken(refreshToken);
        const payload = jwt.decode(accessToken) as {
            userId: string;
            username: string;
            roles: string[];
            grantAll: boolean;
        };

        expect(payload.userId).toBe(user._id.toString());
        expect(payload.username).toBe(user.username);
        expect(payload.roles).toEqual([role.name]);
        expect(payload.grantAll).toBe(true);
    });

    it("rejects refresh tokens whose payload user does not own the stored token", async () => {
        const role = await RoleModel.create({
            name: `${runId}_refresh_owner_role`,
            permissions: [],
            grant_all: true,
            status: true,
        });

        const user = await UserModel.create({
            username: `${runId}_refresh_owner_user`,
            password: "not-used-by-refresh-token",
            roles: [role._id],
            status: true,
            detail_user: {
                user_code: `${runId}_refresh_owner_user_code`,
                name: "Refresh Owner User",
                gender: Gender.OTHER,
            },
        });

        const refreshToken = signJwt(
            { userId: new mongoose.Types.ObjectId().toString(), username: user.username },
            env.jwtconfig.refreshAccessSecret,
            { expiresIn: env.jwtconfig.refreshAccessExpiration }
        );
        await UserModel.findByIdAndUpdate(user._id, {
            refresh_token: hashRefreshToken(refreshToken),
        });

        await expect(new AuthService().refreshToken(refreshToken)).rejects.toThrow(
            "Refresh token has been revoked"
        );
    });

    it("rejects direct reportTemplate updates in system config validation", () => {
        expect(() =>
            UpdateSystemConfigSchema.parse({
                fontSize: 14,
                reportTemplate: "default_template.docx",
            })
        ).toThrow();
    });

    it("escapes fuzzy search input before building Mongo regex filters", () => {
        expect(escapeRegExp("a+b.(c)?")).toBe("a\\+b\\.\\(c\\)\\?");

        const filter = buildSearchFilter("a+b.(c)?", ["username"]);

        expect(filter).toEqual({
            $or: [
                {
                    username: {
                        $regex: "a\\+b\\.\\(c\\)\\?",
                        $options: "i",
                    },
                },
            ],
        });
    });
});
