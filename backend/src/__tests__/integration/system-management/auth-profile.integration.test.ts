import { Gender } from "../../../enums/gender.enum";
import { UserModel } from "../../../modules/system-management/models/user.model";
import { createApp } from "../../helpers/app";
import { createSuperAdmin, login, testPassword } from "../../helpers/auth";
import { cleanupByRunId } from "../../helpers/cleanup";
import { connectTestDb, disconnectTestDb } from "../../helpers/db";
import request from "supertest";

const runId = `auth_profile_${Date.now()}_${Math.random().toString(36).slice(2)}`;

beforeAll(connectTestDb);
beforeEach(async () => cleanupByRunId(runId));
afterEach(async () => cleanupByRunId(runId));
afterAll(async () => {
    await cleanupByRunId(runId);
    await disconnectTestDb();
});

describe("Auth profile integration", () => {
    it("checks password, updates profile/avatar, and changes password", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "auth_profile_admin");
        const token = await login(app, user.username);

        await request(app)
            .post("/api/auth/check-password")
            .set("Authorization", `Bearer ${token}`)
            .send({ password: testPassword })
            .expect(200)
            .expect((res) => {
                expect(res.body.message).toBe("Password is correct");
            });

        await request(app)
            .post("/api/auth/check-password")
            .set("Authorization", `Bearer ${token}`)
            .send({ password: "WrongPassword123!" })
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toBe("Mật khẩu không chính xác");
            });

        await request(app)
            .put("/api/auth/update-profile")
            .set("Authorization", `Bearer ${token}`)
            .send({
                detail_user: {
                    name: `${runId} updated profile`,
                    address: "Updated Address",
                    gender: Gender.MALE,
                },
            })
            .expect(200);

        await request(app)
            .put("/api/auth/change-avatar")
            .set("Authorization", `Bearer ${token}`)
            .attach("avatar", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), {
                filename: "avatar.png",
                contentType: "image/png",
            })
            .expect(200);

        await request(app)
            .put("/api/auth/change-password")
            .set("Authorization", `Bearer ${token}`)
            .send({
                oldPassword: testPassword,
                newPassword: "NewPassword123!",
            })
            .expect(200);

        await request(app)
            .post("/api/auth/login")
            .send({ username: user.username, password: testPassword })
            .expect(403);

        await login(app, user.username, "NewPassword123!");

        const updatedUser = await UserModel.findById(user._id).lean();
        expect(updatedUser?.detail_user?.name).toBe(`${runId} updated profile`);
        expect(updatedUser?.detail_user?.avatar).toContain("data:image/png;base64,");
    });
});
