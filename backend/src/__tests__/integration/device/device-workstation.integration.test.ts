import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { DeviceStatus } from "../../../modules/device-management/enums/device.enum";
import { KeyStatus } from "../../../modules/device-management/enums/key.enum";
import { WorkstationStatus } from "../../../modules/device-management/enums/workstation.enum";
import { DeviceModel } from "../../../modules/device-management/models/device.model";
import { KeyModel } from "../../../modules/device-management/models/key.model";
import { WorkstationModel } from "../../../modules/device-management/models/workstation.model";
import { SampleTypeModel } from "../../../modules/sample-management/models/sample-type.model";
import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { UserModel } from "../../../modules/system-management/models/user.model";
import { TestIndexModel } from "../../../modules/test-index/models/test-index.model";

const env = validateEnv()!;
const runId = `device_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const createdUserIds = new Set<string>();

const cleanupFixtures = async () => {
    await Promise.all([
        DeviceModel.deleteMany({
            $or: [
                { device_code: new RegExp(`^${runId}`) },
                { device_name: new RegExp(`^${runId}`) },
            ],
        }),
        WorkstationModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        KeyModel.deleteMany({ key_value: new RegExp(`^${runId}`) }),
        SampleTypeModel.deleteMany({ sample_type_code: new RegExp(`^${runId}`) }),
        TestIndexModel.deleteMany({ test_index_code: new RegExp(`^${runId}`) }),
        AccessHistoryModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        UserModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        RoleModel.deleteMany({ name: new RegExp(`^${runId}`) }),
    ]);

    createdUserIds.clear();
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

    createdUserIds.add(user._id.toString());
    return { user, role };
};

const login = async (app: Express, username: string) => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ username, password })
        .expect(200);

    return response.body.accessToken as string;
};

const createKey = async (createdBy: Types.ObjectId, suffix: string) =>
    KeyModel.create({
        key_value: `${runId}_${suffix}_key`,
        status: KeyStatus.UNUSED,
        exp: 30,
        created_by: createdBy,
    });

const createSampleType = async (createdBy: Types.ObjectId) =>
    SampleTypeModel.create({
        sample_type_code: `${runId}_SERUM`,
        type_name: `${runId} serum`,
        storage_conditions: "2-8C",
        created_by: createdBy,
    });

const createTestIndex = async (createdBy: Types.ObjectId, suffix: string) =>
    TestIndexModel.create({
        test_index_code: `${runId}_${suffix}`,
        index_name: `${runId} ${suffix}`,
        created_by: createdBy,
    });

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

describe("Device, Workstation, and DeviceTestIndex E2E", () => {
    it("creates, reads, updates, deactivates, and deletes workstation records", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("workstation_admin");
        const token = await login(app, admin.username);
        const key = await createKey(admin._id, "workstation");

        const createResponse = await request(app)
            .post("/api/workstations")
            .set("Authorization", `Bearer ${token}`)
            .send({
                name: `${runId} workstation`,
                workstation_link: `http://127.0.0.1:9/${runId}`,
                key: key.key_value,
            })
            .expect(201);

        expect(createResponse.body).toMatchObject({
            success: true,
            message: "Tạo thành công workstation",
            data: {
                name: `${runId} workstation`,
                workstation_link: `http://127.0.0.1:9/${runId}`,
                status: WorkstationStatus.ACTIVE,
            },
        });

        const workstationId = createResponse.body.data._id;
        const usedKey = await KeyModel.findById(key._id).lean();
        expect(usedKey?.status).toBe(KeyStatus.USED);
        expect(usedKey?.assigned_workstation?.toString()).toBe(workstationId);
        expect(usedKey?.used_at).toBeDefined();
        expect(usedKey?.end_at).toBeDefined();
        expect(usedKey?.key_hash).toBeDefined();
        expect(usedKey?.key_value).toContain("...");
        expect(usedKey?.key_value).not.toBe(key.key_value);

        const listResponse = await request(app)
            .get("/api/workstations")
            .query({ search: `${runId} workstation` })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(listResponse.body).toMatchObject({
            success: true,
            total: 1,
            data: [
                expect.objectContaining({
                    _id: workstationId,
                    name: `${runId} workstation`,
                }),
            ],
        });

        const getResponse = await request(app)
            .get(`/api/workstations/${workstationId}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(getResponse.body.data).toMatchObject({
            _id: workstationId,
            name: `${runId} workstation`,
            status: WorkstationStatus.ACTIVE,
        });

        await request(app)
            .put(`/api/workstations/${workstationId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                name: `${runId} workstation edited`,
                workstation_link: `http://127.0.0.1:10/${runId}`,
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.data).toMatchObject({
                    _id: workstationId,
                    name: `${runId} workstation edited`,
                    workstation_link: `http://127.0.0.1:10/${runId}`,
                });
            });

        await request(app)
            .post(`/api/workstations/${workstationId}/deactivate`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.body.data.status).toBe(WorkstationStatus.INACTIVE);
            });

        await request(app)
            .delete(`/api/workstations/${workstationId}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        await expect(WorkstationModel.findById(workstationId).lean()).resolves.toBeNull();
    });

    it("manages devices and maps device test indexes to LIS test indexes", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("device_admin");
        const token = await login(app, admin.username);
        const key = await createKey(admin._id, "device");
        const sampleType = await createSampleType(admin._id);
        const glucoseIndex = await createTestIndex(admin._id, "GLU");
        const altIndex = await createTestIndex(admin._id, "ALT");

        const workstationResponse = await request(app)
            .post("/api/workstations")
            .set("Authorization", `Bearer ${token}`)
            .send({
                name: `${runId} device workstation`,
                workstation_link: `http://127.0.0.1:11/${runId}`,
                key: key.key_value,
            })
            .expect(201);
        const workstationId = workstationResponse.body.data._id;

        const devicePayload = {
            device_code: `${runId}_DEVICE`,
            device_protocol: "ASTM",
            device_name: `${runId} analyzer`,
            device_type: "chemistry",
            supplier: "E2E supplier",
            ip_device: "127.0.0.1",
            status: DeviceStatus.ACTIVE,
            device_encode: "E2EDEVICE",
            technical_link: {
                tcp_client: {
                    ip_address: "127.0.0.1",
                    port: 18081,
                },
            },
            sample_type: sampleType._id.toString(),
            workstation: workstationId,
        };

        const createDeviceResponse = await request(app)
            .post("/api/devices")
            .set("Authorization", `Bearer ${token}`)
            .send(devicePayload)
            .expect(201);

        expect(createDeviceResponse.body).toMatchObject({
            success: true,
            message: "Device created successfully",
            data: {
                device_code: devicePayload.device_code,
                device_name: devicePayload.device_name,
                status: DeviceStatus.NOT_CHECKED,
            },
        });

        const deviceId = createDeviceResponse.body.data._id;
        const workstationWithDevice = await WorkstationModel.findById(
            workstationId
        ).lean();
        expect(workstationWithDevice?.devices.map(String)).toContain(deviceId);

        const listDevicesResponse = await request(app)
            .get("/api/devices")
            .query({ search: devicePayload.device_code })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(listDevicesResponse.body.total).toBe(1);
        expect(listDevicesResponse.body.data[0]).toMatchObject({
            _id: deviceId,
            device_code: devicePayload.device_code,
            workstation: expect.objectContaining({
                _id: workstationId,
                name: `${runId} device workstation`,
            }),
            sample_type: expect.objectContaining({
                _id: sampleType._id.toString(),
                sample_type_code: sampleType.sample_type_code,
            }),
        });

        await request(app)
            .get(`/api/devices/${deviceId}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.body.data).toMatchObject({
                    _id: deviceId,
                    device_code: devicePayload.device_code,
                    device_test_indexes: [],
                });
            });

        await request(app)
            .put(`/api/devices/${deviceId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                supplier: "Updated E2E supplier",
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.data).toMatchObject({
                    _id: deviceId,
                    supplier: "Updated E2E supplier",
                    status: DeviceStatus.NOT_CHECKED,
                });
            });

        await request(app)
            .post(`/api/devices/${deviceId}/test-indexes`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                device_test_index: "GLU_DEVICE",
                device_unit: "mg/dL",
                convert_to: 0.0555,
                test_index: glucoseIndex._id.toString(),
                status: true,
            })
            .expect(201);

        await request(app)
            .post(`/api/devices/${deviceId}/test-indexes`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                device_test_index: "GLU_DEVICE_DUPLICATE",
                device_unit: "mg/dL",
                convert_to: 1,
                test_index: glucoseIndex._id.toString(),
            })
            .expect(409);

        const indexListResponse = await request(app)
            .get(`/api/devices/${deviceId}/test-indexes`)
            .query({ search: "GLU_DEVICE" })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(indexListResponse.body).toMatchObject({
            success: true,
            total: 1,
            data: [
                expect.objectContaining({
                    device_test_index: "GLU_DEVICE",
                    device_unit: "mg/dL",
                    convert_to: 0.0555,
                    status: true,
                    test_index: expect.objectContaining({
                        _id: glucoseIndex._id.toString(),
                        test_index_code: glucoseIndex.test_index_code,
                    }),
                }),
            ],
        });

        await request(app)
            .put(`/api/devices/${deviceId}/test-indexes/${glucoseIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                device_test_index: "GLU_DEVICE_EDITED",
                device_unit: "mmol/L",
                convert_to: 1,
                status: false,
            })
            .expect(200);

        const updatedDevice = await DeviceModel.findById(deviceId).lean();
        expect(updatedDevice?.device_test_indexes).toEqual([
            expect.objectContaining({
                device_test_index: "GLU_DEVICE_EDITED",
                device_unit: "mmol/L",
                convert_to: 1,
                status: false,
                test_index: glucoseIndex._id,
            }),
        ]);

        await request(app)
            .post(`/api/devices/${deviceId}/test-indexes`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                device_test_index: "ALT_DEVICE",
                device_unit: "U/L",
                convert_to: 1,
                test_index: altIndex._id.toString(),
            })
            .expect(201);

        await request(app)
            .delete(`/api/devices/${deviceId}/test-indexes/${glucoseIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        const afterDeleteDevice = await DeviceModel.findById(deviceId).lean();
        expect(afterDeleteDevice?.device_test_indexes).toHaveLength(1);
        expect(afterDeleteDevice?.device_test_indexes[0].test_index.toString()).toBe(
            altIndex._id.toString()
        );

        await request(app)
            .delete(`/api/devices/${deviceId}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        await expect(DeviceModel.findById(deviceId).lean()).resolves.toBeNull();
        const workstationAfterDeviceDelete = await WorkstationModel.findById(
            workstationId
        ).lean();
        expect(workstationAfterDeviceDelete?.devices.map(String)).not.toContain(
            deviceId
        );
    });
});
