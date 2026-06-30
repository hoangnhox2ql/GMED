import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../app";
import { validateEnv } from "../../config/env.config";
import { Gender } from "../../enums/gender.enum";
import { AccessHistoryModel } from "../../modules/system-management/models/access-history.model";
import { RoleModel } from "../../modules/system-management/models/role.model";
import { UserModel } from "../../modules/system-management/models/user.model";
import { DeviceStatus } from "../../modules/device-management/enums/device.enum";
import { DeviceModel } from "../../modules/device-management/models/device.model";
import { SampleTypeModel } from "../../modules/sample-management/models/sample-type.model";
import { SampleModel } from "../../modules/sample-management/models/sample.model";
import { TestIndexModel } from "../../modules/test-index/models/test-index.model";
import { TestListModel } from "../../modules/category-management/models/test-list.model";
import { PatientModel } from "../../modules/test-request-management/models/patient.model";
import { TestRequestModel } from "../../modules/test-request-management/models/test-request.model";
import { TestResultModel } from "../../modules/test-request-management/models/test-result.model";

const env = validateEnv()!;
const runId = `seq_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const concurrentCreates = 12;
const createdUserIds = new Set<string>();

const cleanupFixtures = async () => {
    const trackedUserIds = Array.from(createdUserIds)
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));

    await Promise.all([
        TestResultModel.deleteMany({
            $or: [
                { created_by: { $in: trackedUserIds } },
                { sample_code: new RegExp(`^${runId}`) },
            ],
        }),
        TestRequestModel.deleteMany({
            "patient_infor.patient_name": new RegExp(`^${runId}`),
        }),
        SampleModel.deleteMany({ created_by: { $in: trackedUserIds } }),
        DeviceModel.deleteMany({ device_code: new RegExp(`^${runId}`) }),
        PatientModel.deleteMany({ patient_name: new RegExp(`^${runId}`) }),
        TestListModel.deleteMany({ test_list_name: new RegExp(`^${runId}`) }),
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

const createTestListFixture = async (createdBy: Types.ObjectId) => {
    const sampleType = await SampleTypeModel.create({
        sample_type_code: `${runId}_sample_type`,
        type_name: `${runId} sample type`,
        storage_conditions: "Room temperature",
        created_by: createdBy,
    });

    const testIndex = await TestIndexModel.create({
        test_index_code: `${runId}_GLU`,
        index_name: `${runId} glucose`,
        created_by: createdBy,
    });

    const testList = await TestListModel.create({
        test_list_name: `${runId} glucose panel`,
        sample_type: sampleType._id,
        test_indices: [
            {
                test_index_id: testIndex._id,
                test_index_code: testIndex.test_index_code,
                index_name: testIndex.index_name,
                unit: "mmol/L",
                order: 1,
            },
        ],
        created_by: createdBy,
    });

    return { sampleType, testIndex, testList };
};

const uniqueValues = (values: string[]) => new Set(values).size;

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

describe("Sequence-critical workflows E2E", () => {
    it("creates patients, samples, test requests, and test results concurrently without duplicate codes", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("sequence_admin");
        const token = await login(app, admin.username);
        const { sampleType, testIndex, testList } = await createTestListFixture(
            admin._id
        );

        const requestPayloads = Array.from({ length: concurrentCreates }, (_, index) => ({
            test_request: {
                doctor_infor: {
                    doctor_name: "Dr Sequence",
                    department: "Automation",
                    diagnostic: `Sequence diagnostic ${index}`,
                },
                patient_infor: {
                    patient_name: `${runId}_patient_${index}`,
                    dob: "1990-01-01",
                    gender: Gender.OTHER,
                    phone: `09000000${index.toString().padStart(2, "0")}`,
                },
            },
            test_lists: [testList._id.toString()],
        }));

        const createRequestResponses = await Promise.all(
            requestPayloads.map((payload) =>
                request(app)
                    .post("/api/test-requests")
                    .set("Authorization", `Bearer ${token}`)
                    .send(payload)
                    .expect(201)
            )
        );

        expect(createRequestResponses).toHaveLength(concurrentCreates);

        const [patients, testRequests, samples] = await Promise.all([
            PatientModel.find({ patient_name: new RegExp(`^${runId}_patient_`) }).lean(),
            TestRequestModel.find({
                "patient_infor.patient_name": new RegExp(`^${runId}_patient_`),
            }).lean(),
            SampleModel.find({ created_by: admin._id }).lean(),
        ]);

        expect(patients).toHaveLength(concurrentCreates);
        expect(testRequests).toHaveLength(concurrentCreates);
        expect(samples).toHaveLength(concurrentCreates);

        const patientCodes = patients.map((patient) => patient.patient_code);
        const testRequestCodes = testRequests.map((testRequest) => testRequest.test_request_code);
        const sampleCodes = samples.map((sample) => sample.sample_code);

        expect(uniqueValues(patientCodes)).toBe(concurrentCreates);
        expect(uniqueValues(testRequestCodes)).toBe(concurrentCreates);
        expect(uniqueValues(sampleCodes)).toBe(concurrentCreates);
        expect(patientCodes.every((code) => /^PT\d+$/.test(code))).toBe(true);
        expect(testRequestCodes.every((code) => /^TR\d+$/.test(code))).toBe(true);
        expect(sampleCodes.every((code) => /^\d+$/.test(code))).toBe(true);

        const device = await DeviceModel.create({
            device_code: `${runId}_SEQ_DEVICE`,
            device_protocol: "tcp_server",
            device_name: `${runId} sequence analyzer`,
            status: DeviceStatus.ACTIVE,
            sample_type: sampleType._id,
            workstation: new Types.ObjectId(),
            created_by: admin._id,
        });

        await Promise.all(
            testRequests.map((testRequest) => {
                const latestExecution = testRequest.test_lists[0].test_execution[0];

                return request(app)
                    .post("/api/samples/record")
                    .set("Authorization", `Bearer ${token}`)
                    .send({
                        sample_id: latestExecution.sample.toString(),
                        test_request_id: testRequest._id.toString(),
                    })
                    .expect(200);
            })
        );

        await Promise.all(
            testRequests.map((testRequest) => {
                const latestExecution = testRequest.test_lists[0].test_execution[0];

                return request(app)
                    .put(`/api/samples/analyze/${latestExecution.sample.toString()}`)
                    .set("Authorization", `Bearer ${token}`)
                    .send({ devices: [device._id.toString()] })
                    .expect(200);
            })
        );

        const createResultResponses = await Promise.all(
            sampleCodes.map((sampleCode, index) =>
                request(app)
                    .post("/api/test-results")
                    .set("Authorization", `Bearer ${token}`)
                    .send({
                        sample_code: sampleCode,
                        result_value: [
                            {
                                lis_lab_indicator_id: testIndex.test_index_code,
                                lab_indicator_value: `${index + 1}.0`,
                            },
                        ],
                    })
                    .expect(201)
            )
        );

        expect(createResultResponses).toHaveLength(concurrentCreates);

        const testResults = await TestResultModel.find({
            sample_code: { $in: sampleCodes },
        }).lean();
        const testResultCodes = testResults.map((testResult) => testResult.test_result_code);

        expect(testResults).toHaveLength(concurrentCreates);
        expect(uniqueValues(testResultCodes)).toBe(concurrentCreates);
        expect(testResultCodes.every((code) => /^TRS\d+$/.test(code))).toBe(true);
    });
});
