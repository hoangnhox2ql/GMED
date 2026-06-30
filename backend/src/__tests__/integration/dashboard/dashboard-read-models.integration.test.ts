import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { TestRequestStatus } from "../../../enums/test-request.enum";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { DeviceStatus } from "../../../modules/device-management/enums/device.enum";
import { KeyStatus } from "../../../modules/device-management/enums/key.enum";
import { WorkstationStatus } from "../../../modules/device-management/enums/workstation.enum";
import { DeviceModel } from "../../../modules/device-management/models/device.model";
import { KeyModel } from "../../../modules/device-management/models/key.model";
import { WorkstationModel } from "../../../modules/device-management/models/workstation.model";
import { SampleModel } from "../../../modules/sample-management/models/sample.model";
import { SampleTypeModel } from "../../../modules/sample-management/models/sample-type.model";
import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { UserModel } from "../../../modules/system-management/models/user.model";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";

const env = validateEnv()!;
const runId = `dashboard_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";

const cleanupFixtures = async () => {
    const sampleTypes = await SampleTypeModel.find({
        sample_type_code: new RegExp(`^${runId}`),
    }).lean();
    const sampleTypeIds = sampleTypes.map((sampleType) => sampleType._id);

    await Promise.all([
        TestRequestModel.deleteMany({
            "patient_infor.patient_name": new RegExp(`^${runId}`),
        }),
        SampleModel.deleteMany({
            $or: [
                { sample_type: { $in: sampleTypeIds } },
                { sample_code: new RegExp(`^${runId}`) },
            ],
        }),
        DeviceModel.deleteMany({ device_code: new RegExp(`^${runId}`) }),
        WorkstationModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        KeyModel.deleteMany({ key_value: new RegExp(`^${runId}`) }),
        TestListModel.deleteMany({ test_list_name: new RegExp(`^${runId}`) }),
        SampleTypeModel.deleteMany({ sample_type_code: new RegExp(`^${runId}`) }),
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

const createSuperAdmin = async () => {
    const role = await RoleModel.create({
        name: `${runId}_admin_role`,
        grant_all: true,
        status: true,
        description: "Dashboard E2E SuperAdmin role",
    });

    const user = await UserModel.create({
        username: `${runId}_admin`,
        password: await bcrypt.hash(password, 10),
        roles: [role._id],
        status: true,
        detail_user: {
            user_code: `${runId}_admin_code`,
            name: `${runId} admin`,
            gender: Gender.OTHER,
        },
    });

    return user;
};

const login = async (app: Express, username: string) => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ username, password })
        .expect(200);

    return response.body.accessToken as string;
};

const createSampleType = (code: string, name: string) =>
    SampleTypeModel.create({
        sample_type_code: `${runId}_${code}`,
        type_name: `${runId} ${name}`,
        storage_conditions: "2-8C",
    });

const createSample = async (
    sampleTypeId: Types.ObjectId,
    createdAt: Date,
    overrides: Partial<{
        sample_date: Date;
        devices: Types.ObjectId[];
        test_result: Types.ObjectId;
        sample_code: string;
    }> = {}
) => {
    const sample = await SampleModel.create({
        sample_code: overrides.sample_code,
        sample_type: sampleTypeId,
        sample_date: overrides.sample_date,
        devices: overrides.devices,
        test_result: overrides.test_result,
    });

    await SampleModel.collection.updateOne(
        { _id: sample._id },
        {
            $set: {
                created_at: createdAt,
                updated_at: createdAt,
            },
        }
    );

    return SampleModel.findById(sample._id).lean();
};

const createRequest = async (
    status: number,
    createdAt: Date,
    testLists: { name: string; status?: number; sample?: any }[]
) => {
    const requestDoc = await TestRequestModel.create({
        doctor_infor: {
            doctor_name: "Dashboard Doctor",
            department: "Dashboard Department",
            diagnostic: "Dashboard read-model",
        },
        patient_infor: {
            patient_code: `${runId}_patient_${Math.random().toString(36).slice(2)}`,
            patient_name: `${runId} patient ${Math.random().toString(36).slice(2)}`,
            dob: new Date("1990-01-01"),
            gender: Gender.OTHER,
        },
        status,
        test_lists: testLists.map((testList, index) => ({
            test_list_name: testList.name,
            test_list_code: `${runId}_TL_${index}_${Math.random()
                .toString(36)
                .slice(2)}`,
            status: testList.status ?? TestRequestTestListStatus.WAITINGFORSAMPLING,
            status_logs: [],
            test_list: new Types.ObjectId(),
            test_execution: testList.sample
                ? [
                      {
                          sample: testList.sample._id,
                          sample_code: testList.sample.sample_code,
                      },
                  ]
                : [],
        })),
    });

    await TestRequestModel.collection.updateOne(
        { _id: requestDoc._id },
        {
            $set: {
                created_at: createdAt,
                updated_at: createdAt,
            },
        }
    );

    return TestRequestModel.findById(requestDoc._id).lean();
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

describe("Dashboard stats and read models E2E", () => {
    it("returns overview count deltas for today's requests and sample states", async () => {
        const app = createApp();
        const admin = await createSuperAdmin();
        const token = await login(app, admin.username);
        const sampleType = await createSampleType("OVERVIEW", "overview serum");

        const before = await request(app)
            .get("/api/test-requests/overview")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        await createRequest(TestRequestStatus.PROCESSING, new Date(), [
            { name: `${runId} overview request` },
        ]);
        await createSample(sampleType._id, new Date());
        await createSample(sampleType._id, new Date(), { sample_date: new Date() });
        await createSample(sampleType._id, new Date(), {
            sample_date: new Date(),
            devices: [new Types.ObjectId()],
        });

        const after = await request(app)
            .get("/api/test-requests/overview")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(after.body.todayTestRequestCount).toBe(
            before.body.todayTestRequestCount + 1
        );
        expect(after.body.notCollectedSampleCount).toBe(
            before.body.notCollectedSampleCount + 1
        );
        expect(after.body.notAnalyzedSampleCount).toBe(
            before.body.notAnalyzedSampleCount + 1
        );
        expect(after.body.waitingForResultSampleCount).toBe(
            before.body.waitingForResultSampleCount + 1
        );
    });

    it("returns request, sample, and service ratio stats within a date range", async () => {
        const app = createApp();
        const admin = await createSuperAdmin();
        const token = await login(app, admin.username);
        const serum = await createSampleType("SERUM", "serum");
        const plasma = await createSampleType("PLASMA", "plasma");
        const inRange = new Date("2026-04-10T10:00:00.000Z");
        const outOfRange = new Date("2026-03-10T10:00:00.000Z");

        await createSample(serum._id, inRange);
        await createSample(serum._id, inRange);
        await createSample(plasma._id, inRange);
        await createSample(plasma._id, outOfRange);

        await createRequest(TestRequestStatus.COMPLETED, inRange, [
            { name: `${runId} CBC` },
            { name: `${runId} Glucose` },
        ]);
        await createRequest(TestRequestStatus.SENT, inRange, [
            { name: `${runId} CBC` },
        ]);
        await createRequest(TestRequestStatus.CANCELED, inRange, [
            { name: `${runId} Glucose` },
        ]);
        await createRequest(TestRequestStatus.COMPLETED, outOfRange, [
            { name: `${runId} Out Of Range` },
        ]);

        const query = {
            groupBy: "day",
            startDate: "2026-04-10",
            endDate: "2026-04-11",
        };

        const requestStats = await request(app)
            .get("/api/test-requests/stats")
            .query({ ...query, type: "request" })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(requestStats.body.data).toEqual([
            {
                date: "2026-04-10",
                completed: 2,
                cancelled: 1,
            },
        ]);

        const sampleStats = await request(app)
            .get("/api/test-requests/stats")
            .query({ ...query, type: "sample" })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(sampleStats.body.data).toEqual(
            expect.arrayContaining([
                { name: serum.type_name, count: 2 },
                { name: plasma.type_name, count: 1 },
            ])
        );
        expect(sampleStats.body.data).toHaveLength(2);

        const ratioStats = await request(app)
            .get("/api/test-requests/services-ratio")
            .query(query)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(ratioStats.body.data).toEqual([
            {
                totalCount: 4,
                services: expect.arrayContaining([
                    expect.objectContaining({
                        name: `${runId} CBC`,
                        count: 2,
                        percentage: 50,
                    }),
                    expect.objectContaining({
                        name: `${runId} Glucose`,
                        count: 2,
                        percentage: 50,
                    }),
                ]),
            },
        ]);
    });

    it("returns device usage stats for analyzed samples within a date range", async () => {
        const app = createApp();
        const admin = await createSuperAdmin();
        const token = await login(app, admin.username);
        const sampleType = await createSampleType("DEVICE", "device serum");
        const inRange = new Date("2026-04-12T10:00:00.000Z");
        const outOfRange = new Date("2026-03-12T10:00:00.000Z");
        const key = await KeyModel.create({
            key_value: `${runId}_device_key`,
            status: KeyStatus.USED,
        });
        const workstation = await WorkstationModel.create({
            name: `${runId}_device_workstation`,
            workstation_link: `${runId}_device_workstation_link`,
            status: WorkstationStatus.ACTIVE,
            key: key._id,
        });
        const deviceA = await DeviceModel.create({
            device_code: `${runId}_DEVICE_A`,
            device_protocol: "tcp_server",
            device_name: `${runId} analyzer A`,
            status: DeviceStatus.ACTIVE,
            sample_type: sampleType._id,
            workstation: workstation._id,
        });
        const deviceB = await DeviceModel.create({
            device_code: `${runId}_DEVICE_B`,
            device_protocol: "tcp_server",
            device_name: `${runId} analyzer B`,
            status: DeviceStatus.ACTIVE,
            sample_type: sampleType._id,
            workstation: workstation._id,
        });

        await createSample(sampleType._id, inRange, {
            sample_date: inRange,
            devices: [deviceA._id],
        });
        await createSample(sampleType._id, inRange, {
            sample_date: inRange,
            devices: [deviceA._id, deviceB._id],
        });
        await createSample(sampleType._id, outOfRange, {
            sample_date: outOfRange,
            devices: [deviceB._id],
        });
        await createSample(sampleType._id, inRange);

        const response = await request(app)
            .get("/api/samples/device-usage-stats")
            .query({
                groupBy: "day",
                startDate: "2026-04-12",
                endDate: "2026-04-13",
            })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(response.body).toMatchObject({ success: true });
        expect(response.body.data).toEqual([
            {
                device_code: `${runId}_DEVICE_A`,
                device_name: `${runId} analyzer A`,
                count: 2,
            },
            {
                device_code: `${runId}_DEVICE_B`,
                device_name: `${runId} analyzer B`,
                count: 1,
            },
        ]);
    });
});
