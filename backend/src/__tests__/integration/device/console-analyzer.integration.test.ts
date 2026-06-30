import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";
import { randomUUID } from "crypto";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { TestResultStatus } from "../../../enums/test-result.enum";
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
import { TestIndexModel } from "../../../modules/test-index/models/test-index.model";
import { PatientModel } from "../../../modules/test-request-management/models/patient.model";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";
import { TestResultModel } from "../../../modules/test-request-management/models/test-result.model";

const env = validateEnv()!;
const runId = `console_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const createdUserIds = new Set<string>();
const createdKeyIds = new Set<string>();
const createdKeyValues = new Set<string>();
const createdSampleCodes = new Set<string>();

const cleanupFixtures = async () => {
    const trackedUserIds = Array.from(createdUserIds)
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));

    const trackedKeyIds = Array.from(createdKeyIds)
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));

    await Promise.all([
        TestResultModel.deleteMany({
            sample_code: { $in: Array.from(createdSampleCodes) },
        }),
        TestRequestModel.deleteMany({
            "patient_infor.patient_name": new RegExp(`^${runId}`),
        }),
        SampleModel.deleteMany({ created_by: { $in: trackedUserIds } }),
        PatientModel.deleteMany({ patient_name: new RegExp(`^${runId}`) }),
        DeviceModel.deleteMany({ device_code: new RegExp(`^${runId}`) }),
        WorkstationModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        KeyModel.deleteMany({
            $or: [
                { _id: { $in: trackedKeyIds } },
                { key_value: { $in: Array.from(createdKeyValues) } },
            ],
        }),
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
    createdKeyIds.clear();
    createdKeyValues.clear();
    createdSampleCodes.clear();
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

const createConsoleKey = async (suffix: string, status = KeyStatus.UNUSED) => {
    const keyValue = randomUUID();
    createdKeyValues.add(keyValue);

    const key = await KeyModel.create({
        key_value: keyValue,
        status,
        exp: 30,
    });
    createdKeyIds.add(key._id.toString());

    return Object.assign(key, { key_value: keyValue }) as typeof key & {
        key_value: string;
    };
};

const createAnalyzerFixture = async (
    app: Express,
    apiKey: string,
    createdBy: Types.ObjectId
) => {
    const workstationResponse = await request(app)
        .post("/api/console/workstations")
        .set("api-key", apiKey)
        .send({
            name: `${runId} console workstation`,
            workstation_link: `http://127.0.0.1:12/${runId}`,
        })
        .expect(201);

    const sampleType = await SampleTypeModel.create({
        sample_type_code: `${runId}_SERUM`,
        type_name: `${runId} serum`,
        storage_conditions: "2-8C",
        created_by: createdBy,
    });

    const glucoseIndex = await TestIndexModel.create({
        test_index_code: `${runId}_GLU`,
        index_name: `${runId} glucose`,
        created_by: createdBy,
    });

    const ignoredIndex = await TestIndexModel.create({
        test_index_code: `${runId}_IGNORED`,
        index_name: `${runId} ignored`,
        created_by: createdBy,
    });

    const testCatalogue = await TestCatalogueModel.create({
        test_catalogue_name: `${runId} console chemistry`,
        created_by: createdBy,
    });

    const testList = await TestListModel.create({
        test_list_name: `${runId} console glucose`,
        sample_type: sampleType._id,
        test_catalogue: [testCatalogue._id],
        test_indices: [
            {
                test_index_id: glucoseIndex._id,
                test_index_code: glucoseIndex.test_index_code,
                index_name: glucoseIndex.index_name,
                unit: "mmol/L",
                order: 1,
                range_age: "adult",
                ranges: {
                    normal_values: "3.9-5.5",
                },
            },
        ],
        near_appointment_hours: 1,
        created_by: createdBy,
    });

    await TestCatalogueModel.updateOne(
        { _id: testCatalogue._id },
        { $push: { test_lists: testList._id } }
    );

    const device = await DeviceModel.create({
        device_code: `${runId}_ANALYZER`,
        device_protocol: "ASTM",
        device_name: `${runId} analyzer`,
        device_type: "chemistry",
        supplier: "Console E2E",
        status: DeviceStatus.ACTIVE,
        technical_link: {
            tcp_client: {
                ip_address: "127.0.0.1",
                port: 18082,
            },
        },
        sample_type: sampleType._id,
        workstation: workstationResponse.body.data._id,
        device_test_indexes: [
            {
                device_test_index: "GLU_MACHINE",
                device_unit: "mg/dL",
                convert_to: 0.0555,
                status: true,
                test_index: glucoseIndex._id,
            },
            {
                device_test_index: "IGNORED_MACHINE",
                device_unit: "unit",
                convert_to: 1,
                status: true,
                test_index: ignoredIndex._id,
            },
        ],
        created_by: createdBy,
    });

    return {
        workstationId: workstationResponse.body.data._id as string,
        sampleType,
        glucoseIndex,
        ignoredIndex,
        testList,
        device,
    };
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
                    doctor_name: "Dr Console",
                    department: "Analyzer",
                    diagnostic: "Console analyzer flow",
                },
                patient_infor: {
                    patient_name: patientName,
                    dob: "1990-01-02",
                    gender: Gender.OTHER,
                    phone: "0900000101",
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

describe("Console analyzer E2E", () => {
    it("requires valid key auth, returns device mappings, and stores machine results", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("console_admin");
        const token = await login(app, admin.username);
        const unusedKey = await createConsoleKey("unused");

        await request(app)
            .post("/api/console/device-test-index")
            .send({ barcode_id: "missing", analyzer_code: "missing" })
            .expect(401);

        await request(app)
            .post("/api/console/device-test-index")
            .set("api-key", unusedKey.key_value)
            .send({ barcode_id: "missing", analyzer_code: "missing" })
            .expect(401);

        const { glucoseIndex, ignoredIndex, testList, device, workstationId } =
            await createAnalyzerFixture(app, unusedKey.key_value, admin._id);

        const usedKey = await KeyModel.findById(unusedKey._id).lean();
        expect(usedKey).toMatchObject({
            status: KeyStatus.USED,
        });
        expect(usedKey?.assigned_workstation?.toString()).toBe(workstationId);
        expect(usedKey?.used_at).toBeDefined();
        expect(usedKey?.end_at).toBeDefined();
        expect(usedKey?.key_hash).toBeDefined();
        expect(usedKey?.key_value).toContain("...");
        expect(usedKey?.key_value).not.toBe(unusedKey.key_value);

        await request(app)
            .post("/api/console/workstations")
            .set("api-key", unusedKey.key_value)
            .send({
                name: `${runId} duplicate console workstation`,
                workstation_link: `http://127.0.0.1:13/${runId}`,
            })
            .expect(401);

        const patientName = `${runId} patient`;
        const testRequest = await createTestRequest(
            app,
            token,
            testList._id.toString(),
            patientName
        );
        const sampleExecution = testRequest.test_lists[0].test_execution[0];
        const sampleId = sampleExecution.sample as string;
        const sampleCode = sampleExecution.sample_code as string;
        createdSampleCodes.add(sampleCode);

        await request(app)
            .post("/api/samples/record")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: sampleId,
                test_request_id: testRequest._id,
            })
            .expect(200);

        await request(app)
            .put(`/api/samples/analyze/${sampleId}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ devices: [device._id.toString()] })
            .expect(200);

        const mappingResponse = await request(app)
            .post("/api/console/device-test-index")
            .set("api-key", unusedKey.key_value)
            .send({
                barcode_id: sampleCode,
                analyzer_code: device.device_code,
            })
            .expect(200);

        expect(mappingResponse.body.data).toEqual({
            lis_lab_indicator: ["GLU_MACHINE"],
        });

        await request(app)
            .post("/api/console/test-results")
            .set("api-key", unusedKey.key_value)
            .send({
                check: false,
                results: {
                    barcode: sampleCode,
                    device_code: device.device_code,
                    data: [
                        {
                            lis_lab_indicator_id: "GLU_MACHINE",
                            lab_indicator_value: "96",
                        },
                        {
                            lis_lab_indicator_id: "IGNORED_MACHINE",
                            lab_indicator_value: "999",
                        },
                    ],
                },
            })
            .expect(201)
            .expect((res) => {
                expect(res.body).toMatchObject({
                    success: true,
                    message: "Test result created successfully",
                });
            });

        const createdResult = await TestResultModel.findOne({
            sample_code: sampleCode,
        }).lean();
        const linkedSample = await SampleModel.findById(sampleId).lean();
        const updatedRequest = await TestRequestModel.findById(
            testRequest._id
        ).lean();

        expect(createdResult).toMatchObject({
            sample_code: sampleCode,
            status: TestResultStatus.IN_REVIEW,
            device_value: [
                expect.objectContaining({
                    lis_lab_indicator_id: glucoseIndex.test_index_code,
                    lab_indicator_value: "96",
                    status: false,
                }),
                expect.objectContaining({
                    lis_lab_indicator_id: ignoredIndex.test_index_code,
                    lab_indicator_value: "999",
                    status: false,
                }),
            ],
        });
        expect(createdResult?.test_result_code).toMatch(/^TRS\d+$/);
        expect(createdResult?.status_logs.at(-1)).toContain(
            `${TestResultStatus.IN_REVIEW} - `
        );
        expect(createdResult?.status_logs.at(-1)).toContain(device.device_code);
        expect(linkedSample?.test_result?.toString()).toBe(
            createdResult?._id.toString()
        );
        expect(updatedRequest?.test_lists[0].status).toBe(
            TestRequestTestListStatus.COMPLETED
        );
        expect(updatedRequest?.test_lists[0].status_logs.at(-1)).toContain(
            `${TestRequestTestListStatus.COMPLETED} - `
        );
        expect(updatedRequest?.test_lists[0].status_logs.at(-1)).toContain(
            device.device_code
        );

        await request(app)
            .post("/api/console/test-results")
            .set("api-key", unusedKey.key_value)
            .send({
                check: false,
                results: {
                    barcode: sampleCode,
                    device_code: device.device_code,
                    data: [
                        {
                            lis_lab_indicator_id: "GLU_MACHINE",
                            lab_indicator_value: "97",
                        },
                    ],
                },
            })
            .expect(409)
            .expect((res) => {
                expect(res.body.message).toContain(
                    "Test list không ở trạng thái sẵn sàng nhận kết quả"
                );
            });

        const resultRows = await TestResultModel.find({
            sample_code: sampleCode,
        }).lean();
        expect(resultRows).toHaveLength(1);
        expect(resultRows[0].device_value).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    lis_lab_indicator_id: glucoseIndex.test_index_code,
                    lab_indicator_value: "96",
                }),
            ])
        );
        expect(resultRows[0].status_logs.at(-1)).toContain(device.device_code);
    });

    it("accepts check=true setup payloads only as connection checks", async () => {
        const originalFetch = global.fetch;
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            headers: {
                get: () => "application/json",
            },
            json: async () => ({ success: true }),
        }) as any;

        try {
            const app = createApp();
            const { user: admin } = await createSuperAdmin("console_check");
            const unusedKey = await createConsoleKey("check");
            const { device } = await createAnalyzerFixture(
                app,
                unusedKey.key_value,
                admin._id
            );

            await DeviceModel.updateOne(
                { _id: device._id },
                {
                    $set: {
                        status: DeviceStatus.CHECKING,
                        old_status: DeviceStatus.INACTIVE,
                    },
                }
            );

            await request(app)
                .post("/api/console/test-results")
                .set("api-key", unusedKey.key_value)
                .send({
                    check: true,
                    results: {
                        device_code: device.device_code,
                    },
                })
                .expect(201)
                .expect((res) => {
                    expect(res.body.data.status).toBe(DeviceStatus.INACTIVE);
                });

            expect(global.fetch).toHaveBeenCalledWith(
                expect.stringContaining("/api/tcp/disconnect"),
                expect.any(Object)
            );
            await expect(
                TestResultModel.findOne({
                    sample_code: new RegExp(`^${runId}`),
                })
            ).resolves.toBeNull();
        } finally {
            global.fetch = originalFetch;
        }
    });

    it("rejects machine results for unknown barcodes without creating results", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("console_unknown_barcode");
        const unusedKey = await createConsoleKey("unknown-barcode");
        const { device } = await createAnalyzerFixture(
            app,
            unusedKey.key_value,
            admin._id
        );

        await request(app)
            .post("/api/console/test-results")
            .set("api-key", unusedKey.key_value)
            .send({
                check: false,
                results: {
                    barcode: `${runId}_missing_barcode`,
                    device_code: device.device_code,
                    data: [
                        {
                            lis_lab_indicator_id: "GLU_MACHINE",
                            lab_indicator_value: "96",
                        },
                    ],
                },
            })
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toContain(
                    "Không tìm thấy yêu cầu ứng với barcode"
                );
            });

        await expect(
            TestResultModel.findOne({ sample_code: `${runId}_missing_barcode` })
        ).resolves.toBeNull();
    });

    it("rejects machine results when the device is not attached to the sample", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("console_unattached");
        const token = await login(app, admin.username);
        const unusedKey = await createConsoleKey("unattached");
        const { testList, device } = await createAnalyzerFixture(
            app,
            unusedKey.key_value,
            admin._id
        );
        const patientName = `${runId} unattached patient`;
        const testRequest = await createTestRequest(
            app,
            token,
            testList._id.toString(),
            patientName
        );
        const sampleExecution = testRequest.test_lists[0].test_execution[0];
        const sampleId = sampleExecution.sample as string;
        const sampleCode = sampleExecution.sample_code as string;
        createdSampleCodes.add(sampleCode);

        await request(app)
            .post("/api/samples/record")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_id: sampleId,
                test_request_id: testRequest._id,
            })
            .expect(200);

        await request(app)
            .post("/api/console/test-results")
            .set("api-key", unusedKey.key_value)
            .send({
                check: false,
                results: {
                    barcode: sampleCode,
                    device_code: device.device_code,
                    data: [
                        {
                            lis_lab_indicator_id: "GLU_MACHINE",
                            lab_indicator_value: "96",
                        },
                    ],
                },
            })
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toContain("Thiết bị không thuộc yêu cầu này");
            });

        const unchangedRequest = await TestRequestModel.findById(
            testRequest._id
        ).lean();
        expect(unchangedRequest?.test_lists[0].status).not.toBe(
            TestRequestTestListStatus.COMPLETED
        );
    });
});
