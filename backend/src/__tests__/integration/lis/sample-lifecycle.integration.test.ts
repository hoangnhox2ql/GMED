import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { TestCatalogueModel } from "../../../modules/category-management/models/test-catalogue.model";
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
import { PatientModel } from "../../../modules/test-request-management/models/patient.model";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";
import { TestIndexModel } from "../../../modules/test-index/models/test-index.model";

const env = validateEnv()!;
const runId = `sample_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const createdUserIds = new Set<string>();

const cleanupFixtures = async () => {
    const trackedUserIds = Array.from(createdUserIds)
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));

    await Promise.all([
        TestRequestModel.deleteMany({
            "patient_infor.patient_name": new RegExp(`^${runId}`),
        }),
        SampleModel.deleteMany({ created_by: { $in: trackedUserIds } }),
        PatientModel.deleteMany({ patient_name: new RegExp(`^${runId}`) }),
        DeviceModel.deleteMany({ device_code: new RegExp(`^${runId}`) }),
        WorkstationModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        KeyModel.deleteMany({ key_value: new RegExp(`^${runId}`) }),
        TestListModel.deleteMany({ test_list_name: new RegExp(`^${runId}`) }),
        TestCatalogueModel.deleteMany({
            test_catalogue_name: new RegExp(`^${runId}`),
        }),
        TestIndexModel.deleteMany({ test_index_code: new RegExp(`^${runId}`) }),
        SampleTypeModel.deleteMany({ sample_type_code: new RegExp(`^${runId}`) }),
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

const createLifecycleFixture = async (createdBy: Types.ObjectId) => {
    const sampleType = await SampleTypeModel.create({
        sample_type_code: `${runId}_SERUM`,
        type_name: `${runId} serum`,
        storage_conditions: "2-8C",
        created_by: createdBy,
    });

    const testIndex = await TestIndexModel.create({
        test_index_code: `${runId}_ALT`,
        index_name: `${runId} alanine aminotransferase`,
        created_by: createdBy,
    });

    const testCatalogue = await TestCatalogueModel.create({
        test_catalogue_name: `${runId} chemistry`,
        created_by: createdBy,
    });

    const testList = await TestListModel.create({
        test_list_name: `${runId} liver panel`,
        sample_type: sampleType._id,
        test_catalogue: [testCatalogue._id],
        test_indices: [
            {
                test_index_id: testIndex._id,
                test_index_code: testIndex.test_index_code,
                index_name: testIndex.index_name,
                unit: "U/L",
                order: 1,
                range_age: "adult",
                ranges: {
                    normal_values: "7-56",
                },
            },
        ],
        near_appointment_hours: 2,
        created_by: createdBy,
    });

    await TestCatalogueModel.updateOne(
        { _id: testCatalogue._id },
        { $push: { test_lists: testList._id } }
    );

    const key = await KeyModel.create({
        key_value: `${runId}_device_key`,
        status: KeyStatus.USED,
        created_by: createdBy,
    });

    const workstation = await WorkstationModel.create({
        name: `${runId}_workstation`,
        workstation_link: `${runId}_workstation_link`,
        status: WorkstationStatus.ACTIVE,
        key: key._id,
        created_by: createdBy,
    });

    const device = await DeviceModel.create({
        device_code: `${runId}_DEVICE`,
        device_protocol: "tcp_server",
        device_name: `${runId} analyzer`,
        status: DeviceStatus.ACTIVE,
        sample_type: sampleType._id,
        workstation: workstation._id,
        device_test_indexes: [
            {
                device_test_index: "ALT",
                device_unit: "U/L",
                convert_to: 1,
                status: true,
                test_index: testIndex._id,
            },
        ],
        created_by: createdBy,
    });

    return { sampleType, testIndex, testList, device };
};

const createTestRequest = async (
    app: Express,
    token: string,
    testListId: string,
    patientName: string
) => {
    await request(app)
        .post("/api/test-requests")
        .set("Authorization", `Bearer ${token}`)
        .send({
            test_request: {
                doctor_infor: {
                    doctor_name: "Dr Sample Lifecycle",
                    department: "Laboratory",
                    diagnostic: "Sample lifecycle check",
                },
                patient_infor: {
                    patient_name: patientName,
                    dob: "1991-05-20",
                    gender: Gender.OTHER,
                    phone: "0900000099",
                },
            },
            test_lists: [testListId],
        })
        .expect(201);

    const listResponse = await request(app)
        .get("/api/test-requests")
        .query({ search: patientName })
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

    expect(listResponse.body.total).toBe(1);
    return listResponse.body.data[0];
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

describe("Sample lifecycle E2E", () => {
    it("records, updates appointment, analyzes, and cancels a sample", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("sample_admin");
        const token = await login(app, admin.username);
        const { sampleType, testList, device } = await createLifecycleFixture(
            admin._id
        );
        const patientName = `${runId} patient`;

        const testRequest = await createTestRequest(
            app,
            token,
            testList._id.toString(),
            patientName
        );
        const sampleExecution = testRequest.test_lists[0].test_execution[0];
        const sampleId = sampleExecution.sample;
        const sampleCode = sampleExecution.sample_code;

        const initialSamples = await request(app)
            .get("/api/samples")
            .query({ sample_code: sampleCode })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(initialSamples.body.total).toBe(1);
        expect(initialSamples.body.data[0]).toMatchObject({
            sample_id: sampleId,
            sample_code: sampleCode,
            sample_type_id: sampleType._id.toString(),
            sample_type_name: sampleType.type_name,
            test_request_id: testRequest._id,
            test_request_code: testRequest.test_request_code,
        });
        expect(initialSamples.body.data[0].sample_date).toBeNull();
        expect(initialSamples.body.data[0].test_lists[0]).toMatchObject({
            _id: testList._id.toString(),
            test_list_name: testList.test_list_name,
            status: TestRequestTestListStatus.WAITINGFORSAMPLING,
        });

        await request(app)
            .post("/api/samples/record")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: sampleId,
                test_request_id: testRequest._id,
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.message).toBe("Ghi nhận mẫu thành công");
            });

        const recordedRequest = await TestRequestModel.findById(
            testRequest._id
        ).lean();
        const recordedSample = await SampleModel.findById(sampleId).lean();

        expect(recordedSample?.sample_date).toBeInstanceOf(Date);
        expect(recordedRequest?.test_lists[0].status).toBe(
            TestRequestTestListStatus.SAMPLED
        );
        expect(recordedRequest?.test_lists[0].near_appointment).toBeInstanceOf(
            Date
        );
        expect(recordedRequest?.test_lists[0].status_logs.at(-1)).toContain(
            `${TestRequestTestListStatus.SAMPLED} - `
        );

        const manualNearAppointment = new Date("2030-01-02T03:04:05.000Z");
        await request(app)
            .post("/api/samples/update-appointment")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: sampleId,
                test_request_id: testRequest._id,
                near_appointment: manualNearAppointment.toISOString(),
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.message).toBe("Cập nhật ngày hẹn thành công");
            });

        const appointmentRequest = await TestRequestModel.findById(
            testRequest._id
        ).lean();

        expect(
            appointmentRequest?.test_lists[0].near_appointment?.toISOString()
        ).toBe(manualNearAppointment.toISOString());

        await request(app)
            .put(`/api/samples/analyze/${sampleId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ devices: [device._id.toString()] })
            .expect(200)
            .expect((res) => {
                expect(res.body.message).toBe("Phân tích mẫu thành công");
            });

        const analyzedRequest = await TestRequestModel.findById(
            testRequest._id
        ).lean();
        const analyzedSample = await SampleModel.findById(sampleId).lean();

        expect((analyzedSample?.devices ?? []).map((id) => id.toString())).toContain(
            device._id.toString()
        );
        expect(analyzedRequest?.test_lists[0].status).toBe(
            TestRequestTestListStatus.PROCESSING
        );
        expect(analyzedRequest?.test_lists[0].status_logs.at(-1)).toContain(
            `${TestRequestTestListStatus.PROCESSING} - `
        );

        const analyzedSamples = await request(app)
            .get("/api/samples")
            .query({ sample_code: sampleCode })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(analyzedSamples.body.data[0].sample_date).toEqual(
            recordedSample?.sample_date?.toISOString()
        );
        expect(analyzedSamples.body.data[0].near_appointment).toBe(
            manualNearAppointment.toISOString()
        );
        expect(analyzedSamples.body.data[0].test_lists[0].status).toBe(
            TestRequestTestListStatus.PROCESSING
        );

        await request(app)
            .post("/api/samples/cancel")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: sampleId,
                test_request_id: testRequest._id,
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.message).toBe("Hủy mẫu xét nghiệm thành công");
            });

        const canceledRequest = await TestRequestModel.findById(
            testRequest._id
        ).lean();

        expect(canceledRequest?.test_lists[0].status).toBe(
            TestRequestTestListStatus.CANCELED
        );
        expect(canceledRequest?.test_lists[0].status_logs.at(-1)).toContain(
            `${TestRequestTestListStatus.CANCELED} - `
        );

        const canceledSamples = await request(app)
            .get("/api/samples")
            .query({ sample_code: sampleCode, canceled: true })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(canceledSamples.body.total).toBe(1);
        expect(canceledSamples.body.data[0].test_lists[0].status).toBe(
            TestRequestTestListStatus.CANCELED
        );
    });

    it("rejects invalid sample lifecycle transitions and relations", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("negative_admin");
        const token = await login(app, admin.username);
        const { sampleType, testList } = await createLifecycleFixture(admin._id);

        const firstRequest = await createTestRequest(
            app,
            token,
            testList._id.toString(),
            `${runId} negative patient one`
        );
        const secondRequest = await createTestRequest(
            app,
            token,
            testList._id.toString(),
            `${runId} negative patient two`
        );
        const sampleId = firstRequest.test_lists[0].test_execution[0].sample;

        await request(app)
            .post("/api/samples/record")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: sampleId,
                test_request_id: secondRequest._id,
            })
            .expect(404);

        await request(app)
            .put(`/api/samples/analyze/${sampleId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ devices: [new Types.ObjectId().toString()] })
            .expect(409);

        await request(app)
            .post("/api/samples/record")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: sampleId,
                test_request_id: firstRequest._id,
            })
            .expect(200);

        await request(app)
            .post("/api/samples/record")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: sampleId,
                test_request_id: firstRequest._id,
            })
            .expect(409);

        const inactiveDevice = await DeviceModel.create({
            device_code: `${runId}_INACTIVE_DEVICE`,
            device_protocol: "tcp_server",
            device_name: `${runId} inactive analyzer`,
            status: DeviceStatus.INACTIVE,
            sample_type: sampleType._id,
            workstation: new Types.ObjectId(),
            created_by: admin._id,
        });

        await request(app)
            .put(`/api/samples/analyze/${sampleId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ devices: [inactiveDevice._id.toString()] })
            .expect(409);

        const otherSampleType = await SampleTypeModel.create({
            sample_type_code: `${runId}_OTHER_SAMPLE`,
            type_name: `${runId} other sample`,
            storage_conditions: "Room temp",
            created_by: admin._id,
        });
        const wrongTypeDevice = await DeviceModel.create({
            device_code: `${runId}_WRONG_TYPE_DEVICE`,
            device_protocol: "tcp_server",
            device_name: `${runId} wrong type analyzer`,
            status: DeviceStatus.ACTIVE,
            sample_type: otherSampleType._id,
            workstation: new Types.ObjectId(),
            created_by: admin._id,
        });

        await request(app)
            .put(`/api/samples/analyze/${sampleId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ devices: [wrongTypeDevice._id.toString()] })
            .expect(409);

        await TestRequestModel.updateOne(
            { _id: firstRequest._id },
            {
                $set: {
                    "test_lists.0.status":
                        TestRequestTestListStatus.COMPLETED,
                },
            }
        );

        await request(app)
            .post("/api/samples/cancel")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: sampleId,
                test_request_id: firstRequest._id,
            })
            .expect(409);
    });
});
