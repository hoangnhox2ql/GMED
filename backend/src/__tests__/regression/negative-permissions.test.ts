import bcrypt from "bcryptjs";
import crypto from "crypto";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../app";
import { resetEnvConfigForTests, validateEnv } from "../../config/env.config";
import { Gender } from "../../enums/gender.enum";
import { AccessHistoryModel } from "../../modules/system-management/models/access-history.model";
import { RoleModel } from "../../modules/system-management/models/role.model";
import { UserModel } from "../../modules/system-management/models/user.model";

const hisClientId = `${Date.now()}_negative_his_client`;
const hisSecret = "negative_his_secret";
process.env.HIS_HMAC_CLIENT_ID = hisClientId;
process.env.HIS_HMAC_SECRET = hisSecret;
resetEnvConfigForTests();
const env = validateEnv()!;
const runId = `negative_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const forbiddenMessage = "Ban không có quyền truy cập vào chức năng này";

const cleanupFixtures = async () => {
    await Promise.all([
        AccessHistoryModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        UserModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        RoleModel.deleteMany({ name: new RegExp(`^${runId}`) }),
    ]);
};

const createApp = (): Express => {
    const app = express();
    bootstrapExpress(app);
    return app;
};

const createUser = async ({
    nameSuffix,
    grantAll = false,
}: {
    nameSuffix: string;
    grantAll?: boolean;
}) => {
    const role = await RoleModel.create({
        name: `${runId}_${nameSuffix}_role`,
        grant_all: grantAll,
        permissions: [],
        status: true,
        description: "Negative/permission E2E role",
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

const expectForbidden = (response: request.Response) => {
    expect(response.body).toMatchObject({
        success: false,
        message: forbiddenMessage,
    });
};

const signHisRequest = (method: "POST", path: string, body: unknown) => {
    const timestamp = new Date().toISOString();
    const nonce = crypto.randomBytes(16).toString("hex");
    const rawBody = JSON.stringify(body);
    const bodyHash = crypto.createHash("sha256").update(rawBody).digest("hex");
    const canonical = [method, path, timestamp, nonce, bodyHash].join("\n");
    const signature = crypto
        .createHmac("sha256", hisSecret)
        .update(canonical)
        .digest("hex");

    return {
        "x-his-client-id": hisClientId,
        "x-his-timestamp": timestamp,
        "x-his-nonce": nonce,
        "x-his-signature": signature,
    };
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

describe("Negative and permission E2E", () => {
    it("rejects unauthenticated access to protected endpoints across LIS flows", async () => {
        const app = createApp();
        const objectId = new Types.ObjectId().toString();

        const protectedRequests: Array<() => request.Test> = [
            () => request(app).get("/api/sample-types"),
            () => request(app).post("/api/test-requests").send({}),
            () => request(app).get(`/api/test-requests/${objectId}/details`),
            () => request(app).post("/api/samples/record").send({}),
            () => request(app).post("/api/test-results").send({}),
            () => request(app).get("/api/test-requests/overview"),
            () => request(app).get("/api/config/system"),
            () => request(app).get("/api/devices"),
        ];

        for (const callProtectedRoute of protectedRequests) {
            const response = await callProtectedRoute().expect(401);
            expect(response.body.message).toContain("xác thực token");
        }
    });

    it("denies users without permissions across admin, LIS, dashboard, and device routes", async () => {
        const app = createApp();
        const { user } = await createUser({ nameSuffix: "no_permissions" });
        const token = await login(app, user.username);

        const deniedRequests: Array<() => request.Test> = [
            () => request(app).post("/api/sample-types").send({}),
            () => request(app).post("/api/test-requests").send({}),
            () => request(app).get("/api/test-requests/overview"),
            () => request(app).post("/api/samples/record").send({}),
            () => request(app).post("/api/test-results").send({}),
            () => request(app).get("/api/config/system"),
            () => request(app).get("/api/devices"),
            () => request(app).post("/api/workstations").send({}),
        ];

        for (const callDeniedRoute of deniedRequests) {
            const response = await callDeniedRoute()
                .set("Authorization", `Bearer ${token}`)
                .expect(403);
            expectForbidden(response);
        }
    });

    it("rejects invalid master data, system config, and dashboard read-model input", async () => {
        const app = createApp();
        const { user } = await createUser({
            nameSuffix: "validation_admin",
            grantAll: true,
        });
        const token = await login(app, user.username);

        const sampleTypeResponse = await request(app)
            .post("/api/sample-types")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_type_code: " ",
                type_name: `${runId} missing code`,
                storage_conditions: "Room temperature",
            })
            .expect(400);
        expect(JSON.stringify(sampleTypeResponse.body)).toContain(
            "Ma loai mau khong duoc de trong"
        );

        const systemConfigResponse = await request(app)
            .post("/api/config/system")
            .set("Authorization", `Bearer ${token}`)
            .send({
                fontSize: 4,
                hisEndpoint: "not-a-url",
            })
            .expect(400);
        expect(JSON.stringify(systemConfigResponse.body)).toContain(
            "Cỡ chữ tối thiểu là 8"
        );
        expect(JSON.stringify(systemConfigResponse.body)).toContain(
            "Dia chi HIS khong dung dinh dang"
        );

        const statsResponse = await request(app)
            .get("/api/test-requests/stats")
            .query({
                type: "request",
                groupBy: "day",
                startDate: "2026-04-10",
                endDate: "2026-04-10",
            })
            .set("Authorization", `Bearer ${token}`)
            .expect(400);
        expect(JSON.stringify(statsResponse.body)).toContain(
            "Ngay ket thuc phai sau ngay bat dau"
        );

        const deviceUsageResponse = await request(app)
            .get("/api/samples/device-usage-stats")
            .query({
                groupBy: "day",
                startDate: "2026-04-10",
                endDate: "2026-04-10",
            })
            .set("Authorization", `Bearer ${token}`)
            .expect(400);
        expect(JSON.stringify(deviceUsageResponse.body)).toContain(
            "Ngay ket thuc phai sau ngay bat dau"
        );
    });

    it("rejects invalid patient, test-request, sample, and result workflow payloads", async () => {
        const app = createApp();
        const { user } = await createUser({
            nameSuffix: "workflow_admin",
            grantAll: true,
        });
        const token = await login(app, user.username);
        const missingId = new Types.ObjectId().toString();

        const testRequestResponse = await request(app)
            .post("/api/test-requests")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request: {
                    doctor_infor: {
                        doctor_name: "Dr Negative",
                        department: "Lab",
                        diagnostic: "Invalid workflow payload",
                    },
                    patient_infor: {
                        patient_name: `${runId} missing demographics`,
                    },
                },
                test_lists: [],
            })
            .expect(400);
        expect(JSON.stringify(testRequestResponse.body)).toContain(
            "Tên bệnh nhân, ngày sinh và giới tính là bắt buộc"
        );
        expect(JSON.stringify(testRequestResponse.body)).toContain(
            "It nhat mot dich vu xet nghiem"
        );

        const recordSampleResponse = await request(app)
            .post("/api/samples/record")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: "not-an-object-id",
                test_request_id: missingId,
            })
            .expect(400);
        expect(JSON.stringify(recordSampleResponse.body)).toContain(
            "ID mau khong hop le"
        );

        const updateAppointmentResponse = await request(app)
            .post("/api/samples/update-appointment")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: missingId,
                test_request_id: missingId,
            })
            .expect(400);
        expect(JSON.stringify(updateAppointmentResponse.body)).toContain(
            "Phai cap nhat it nhat mot ngay hen"
        );

        const missingSampleResponse = await request(app)
            .post("/api/test-results")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_code: `${runId}_missing_sample`,
                result_value: [
                    {
                        lis_lab_indicator_id: `${runId}_ALT`,
                        lab_indicator_value: "10",
                    },
                ],
            })
            .expect(404);
        expect(missingSampleResponse.body.message).toBe(
            "Không tìm thấy yêu cầu ứng với barcode"
        );

        const updateResultResponse = await request(app)
            .put(`/api/test-results/${missingId}/update-lab-indicators`)
            .set("Authorization", `Bearer ${token}`)
            .send([])
            .expect(400);
        expect(JSON.stringify(updateResultResponse.body)).toContain(
            "Ít nhất một chỉ số cần cập nhật"
        );
    });

    it("rejects invalid device, console, HIS, and export/report requests", async () => {
        const app = createApp();
        const { user } = await createUser({
            nameSuffix: "integration_admin",
            grantAll: true,
        });
        const token = await login(app, user.username);
        const missingId = new Types.ObjectId().toString();

        const deviceResponse = await request(app)
            .post("/api/devices")
            .set("Authorization", `Bearer ${token}`)
            .send({
                device_code: `${runId}_DEVICE`,
                device_protocol: "tcp_server",
                device_name: `${runId} invalid device`,
                status: 1,
                technical_link: {},
                sample_type: "not-an-object-id",
                workstation: missingId,
            })
            .expect(400);
        expect(JSON.stringify(deviceResponse.body)).toContain(
            "Ít nhất một trong các trường tcp_client, tcp_server hoặc serial phải được cung cấp"
        );
        expect(JSON.stringify(deviceResponse.body)).toContain(
            "ID loại mẫu không hợp lệ"
        );

        const consoleResponse = await request(app)
            .post("/api/console/device-test-index")
            .send({})
            .expect(401);
        expect(consoleResponse.body.message).toBe("Key là bắt buộc");

        const hisPayload = {
            test_request: {
                id_external_system: `${runId}_HIS_INVALID`,
                doctor_infor: {
                    doctor_name: "Dr HIS",
                    department: "External",
                    diagnostic: "Invalid HIS payload",
                },
                patient_infor: {
                    patient_name: `${runId} HIS missing demographics`,
                },
            },
            test_lists: [],
        };
        const hisPath = "/api/test-requests/his";
        const hisResponse = await request(app)
            .post("/api/test-requests/his")
            .set(signHisRequest("POST", hisPath, hisPayload))
            .send(hisPayload)
            .expect(400);
        expect(JSON.stringify(hisResponse.body)).toContain(
            "Tên bệnh nhân, ngày sinh và giới tính là bắt buộc"
        );
        expect(JSON.stringify(hisResponse.body)).toContain(
            "It nhat mot dich vu xet nghiem"
        );

        const exportResponse = await request(app)
            .get(`/api/test-requests/${missingId}/export`)
            .query({ format: "docx" })
            .set("Authorization", `Bearer ${token}`)
            .expect(404);
        expect(exportResponse.body.message).toBe("Không tìm thấy yêu cầu nào");
    });
});
