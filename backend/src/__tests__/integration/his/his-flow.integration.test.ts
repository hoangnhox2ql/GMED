import bcrypt from "bcryptjs";
import crypto from "crypto";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { resetEnvConfigForTests, validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { TestRequestPriority } from "../../../enums/test-request.enum";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { TestCatalogueModel } from "../../../modules/category-management/models/test-catalogue.model";
import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { SampleModel } from "../../../modules/sample-management/models/sample.model";
import { SampleTypeModel } from "../../../modules/sample-management/models/sample-type.model";
import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { UserModel } from "../../../modules/system-management/models/user.model";
import { TestIndexModel } from "../../../modules/test-index/models/test-index.model";
import { PatientModel } from "../../../modules/test-request-management/models/patient.model";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";
import { HisReplayNonceModel } from "../../../modules/test-request-management/models/his-replay-nonce.model";

const hisClientId = `${Date.now()}_his_client`;
const hisSecret = "test_his_secret";
process.env.HIS_HMAC_CLIENT_ID = hisClientId;
process.env.HIS_HMAC_SECRET = hisSecret;
process.env.HIS_MOCK_ENABLED = "true";
resetEnvConfigForTests();
const env = validateEnv()!;
const runId = `his_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const createdUserIds = new Set<string>();

const signHisRequest = (
    method: "GET" | "POST",
    path: string,
    body?: unknown
) => {
    const timestamp = new Date().toISOString();
    const nonce = crypto.randomBytes(16).toString("hex");
    const rawBody = body === undefined ? "" : JSON.stringify(body);
    const bodyHash = crypto.createHash("sha256").update(rawBody).digest("hex");
    const canonical = [
        method,
        path,
        timestamp,
        nonce,
        bodyHash,
    ].join("\n");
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

const hisGet = (app: Express, path: string) =>
    request(app).get(path).set(signHisRequest("GET", path));

const hisPost = (app: Express, path: string, body: Record<string, unknown>) =>
    request(app).post(path).set(signHisRequest("POST", path, body)).send(body);

const cleanupFixtures = async () => {
    const requests = await TestRequestModel.find({
        $or: [
            { test_request_code: new RegExp(`^${runId}`) },
            { "patient_infor.patient_name": new RegExp(`^${runId}`) },
        ],
    }).lean();
    const sampleIds = requests.flatMap((testRequest) =>
        testRequest.test_lists.flatMap((testList) =>
            testList.test_execution.map((execution) => execution.sample)
        )
    );

    const trackedUserIds = Array.from(createdUserIds)
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));

    await Promise.all([
        TestRequestModel.deleteMany({
            $or: [
                { test_request_code: new RegExp(`^${runId}`) },
                { "patient_infor.patient_name": new RegExp(`^${runId}`) },
            ],
        }),
        SampleModel.deleteMany({
            $or: [{ _id: { $in: sampleIds } }, { created_by: { $in: trackedUserIds } }],
        }),
        PatientModel.deleteMany({
            $or: [
                { patient_name: new RegExp(`^${runId}`) },
                { patient_code: new RegExp(`^${runId}`) },
            ],
        }),
        TestListModel.deleteMany({ test_list_name: new RegExp(`^${runId}`) }),
        TestCatalogueModel.deleteMany({
            test_catalogue_name: new RegExp(`^${runId}`),
        }),
        TestIndexModel.deleteMany({ test_index_code: new RegExp(`^${runId}`) }),
        SampleTypeModel.deleteMany({ sample_type_code: new RegExp(`^${runId}`) }),
        AccessHistoryModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        HisReplayNonceModel.deleteMany({ client_id: hisClientId }),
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

const createHisTestListFixture = async () => {
    const sampleType = await SampleTypeModel.create({
        sample_type_code: `${runId}_SERUM`,
        type_name: `${runId} serum`,
        storage_conditions: "2-8C",
    });

    const testIndex = await TestIndexModel.create({
        test_index_code: `${runId}_GLU`,
        index_name: `${runId} glucose`,
    });

    const testCatalogue = await TestCatalogueModel.create({
        test_catalogue_name: `${runId} HIS catalogue`,
        description: "HIS E2E catalogue",
    });

    const parentTestList = await TestListModel.create({
        test_list_code: `${runId}_PANEL`,
        test_list_name: `${runId} HIS parent panel`,
        test_catalogue: [testCatalogue._id],
    });

    const childTestList = await TestListModel.create({
        test_list_code: `${runId}_GLU_PANEL`,
        test_list_parent: parentTestList._id,
        test_list_name: `${runId} HIS glucose panel`,
        sample_type: sampleType._id,
        test_catalogue: [testCatalogue._id],
        test_indices: [
            {
                test_index_id: testIndex._id,
                test_index_code: testIndex.test_index_code,
                index_name: testIndex.index_name,
                unit: "mmol/L",
                order: 1,
                range_age: "adult",
                ranges: {
                    normal_values: "3.9-5.9",
                },
            },
        ],
    });

    return { sampleType, testIndex, parentTestList, childTestList };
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

describe("HIS flow E2E", () => {
    it("serves mock HIS requests by HIS code and returns 404 for unknown codes", async () => {
        const app = createApp();

        await hisGet(app, "/api/his/HIS100000001")
            .expect(200)
            .expect((res) => {
                expect(res.body.test_request).toMatchObject({
                    test_request_code: "TIM456",
                    doctor_infor: {
                        department: "Khoa Tim mạch",
                    },
                    patient_infor: {
                        patient_code: "BN002",
                        patient_name: "Trần Thị Bình",
                    },
                    priority: TestRequestPriority.LEVEL_1,
                });
                expect(res.body.test_lists).toEqual(["TL100000001", "TL100000003"]);
            });

        await hisGet(app, "/api/his/HIS_DOES_NOT_EXIST")
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toBe("Không tìm thấy yêu cầu");
            });
    });

    it("creates a LIS test request from HIS test-list codes and expands child test lists", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("details_admin");
        const token = await login(app, admin.username);
        const { sampleType, testIndex, parentTestList, childTestList } =
            await createHisTestListFixture();
        const externalId = `${runId}_HIS_REQ_1`;
        const patientName = `${runId} HIS new patient`;

        const payload = {
                test_request: {
                    id_external_system: externalId,
                    doctor_infor: {
                        doctor_name: "HIS Doctor",
                        department: "HIS Department",
                        doctoral_degree: "MD",
                        diagnostic: "HIS diagnosis",
                    },
                    patient_infor: {
                        patient_name: patientName,
                        dob: "1990-05-20",
                        gender: Gender.FEMALE,
                        address: "HIS Address",
                        phone: "0900000101",
                        insurance_info: {
                            number_insurance: "BHYT-HIS-001",
                            start_date: "2026-01-01",
                            end_date: "2026-12-31",
                        },
                    },
                    priority: TestRequestPriority.EMERGENCY,
                },
                test_lists: [parentTestList.test_list_code],
            };

        await hisPost(app, "/api/test-requests/his", payload)
            .expect(201)
            .expect((res) => {
                expect(res.body).toMatchObject({
                    success: true,
                    message: "Chỉ định xét nghiệm đã được tạo thành công từ HIS",
                });
            });

        const createdRequest = await TestRequestModel.findOne({
            test_request_code: externalId,
        }).lean();
        expect(createdRequest).toBeTruthy();
        expect(createdRequest).toMatchObject({
            test_request_code: externalId,
            priority: TestRequestPriority.EMERGENCY,
            doctor_infor: {
                doctor_name: "HIS Doctor",
                department: "HIS Department",
                diagnostic: "HIS diagnosis",
            },
            patient_infor: {
                patient_name: patientName,
                gender: Gender.FEMALE,
                address: "HIS Address",
                phone: "0900000101",
            },
        });
        expect(createdRequest!.status_logs[0]).toContain("HIS");
        expect(createdRequest!.patient_infor.patient_code).toMatch(/^PT\d+$/);
        expect(createdRequest!.patient_infor.insurance_info).toContain("BHYT-HIS-001");
        expect(createdRequest!.test_lists).toHaveLength(1);
        expect(createdRequest!.test_lists[0]).toMatchObject({
            test_list_code: childTestList.test_list_code,
            test_list_name: childTestList.test_list_name,
            status: TestRequestTestListStatus.WAITINGFORSAMPLING,
        });
        expect(createdRequest!.test_lists[0].status_logs[0]).toContain("HIS");
        expect(createdRequest!.test_lists[0].test_execution[0].sample_code).toMatch(/^\d+$/);

        const sample = await SampleModel.findById(
            createdRequest!.test_lists[0].test_execution[0].sample
        ).lean();
        expect(sample).toMatchObject({
            sample_type: sampleType._id,
        });

        const detailsResponse = await request(app)
            .get(`/api/test-requests/${createdRequest!._id}/details`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(detailsResponse.body.data.test_results).toEqual([
            expect.objectContaining({
                test_list_name: childTestList.test_list_name,
                sample_code: createdRequest!.test_lists[0].test_execution[0].sample_code,
                sample_type: sampleType.type_name,
                results: [
                    expect.objectContaining({
                        lis_lab_indicator_id: testIndex.test_index_code,
                        lab_indicator_value: null,
                        unit: "mmol/L",
                    }),
                ],
            }),
        ]);
    });

    it("rejects duplicate HIS external ids and stores HIS patient code separately from LIS patient code", async () => {
        const app = createApp();
        const { childTestList } = await createHisTestListFixture();
        const existingPatient = await PatientModel.create({
            patient_name: `${runId} existing HIS patient`,
            dob: new Date("1985-02-10"),
            gender: Gender.MALE,
            address: "Old HIS Address",
            phone: "0900000202",
        });
        const duplicateExternalId = `${runId}_HIS_REQ_DUP`;

        const payload = {
            test_request: {
                id_external_system: duplicateExternalId,
                doctor_infor: {
                    doctor_name: "HIS Duplicate Doctor",
                    department: "HIS Duplicate Department",
                    diagnostic: "HIS duplicate diagnosis",
                },
                patient_infor: {
                    patient_code: existingPatient.patient_code,
                    patient_name: `${runId} should not override`,
                    dob: "2001-01-01",
                    gender: Gender.FEMALE,
                    address: "Updated HIS Address",
                },
            },
            test_lists: [childTestList.test_list_code],
        };

        await hisPost(app, "/api/test-requests/his", payload).expect(201);
        await hisPost(app, "/api/test-requests/his", payload).expect(409);

        const updatedPatient = await PatientModel.findById(existingPatient._id).lean();
        expect(updatedPatient).toMatchObject({
            patient_code: existingPatient.patient_code,
            patient_name: existingPatient.patient_name,
            gender: Gender.MALE,
            address: "Old HIS Address",
            phone: "0900000202",
        });

        const createdRequest = await TestRequestModel.findOne({
            test_request_code: duplicateExternalId,
        }).lean();
        expect(createdRequest!.patient_infor).toMatchObject({
            external_patient_code: existingPatient.patient_code,
            patient_name: `${runId} should not override`,
            gender: Gender.FEMALE,
            address: "Updated HIS Address",
        });
        expect(createdRequest!.patient_infor.patient_code).toMatch(/^PT\d+$/);
        expect(createdRequest!.patient_infor.patient_code).not.toBe(
            existingPatient.patient_code
        );
    });

    it("rejects invalid HIS payloads and unknown HIS test-list codes", async () => {
        const app = createApp();
        const externalId = `${runId}_HIS_REQ_INVALID`;

        const invalidPayload = {
                test_request: {
                    id_external_system: externalId,
                    doctor_infor: {
                        doctor_name: "HIS Doctor",
                        department: "HIS Department",
                        diagnostic: "HIS diagnosis",
                    },
                    patient_infor: {
                        patient_name: `${runId} invalid HIS patient`,
                        dob: "1990-05-20",
                    },
                },
                test_lists: ["UNKNOWN_HIS_CODE"],
            };

        await hisPost(app, "/api/test-requests/his", invalidPayload)
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toContain(
                    "Tên bệnh nhân, ngày sinh và giới tính là bắt buộc"
                );
            });

        const unknownCodePayload = {
                test_request: {
                    id_external_system: externalId,
                    doctor_infor: {
                        doctor_name: "HIS Doctor",
                        department: "HIS Department",
                        diagnostic: "HIS diagnosis",
                    },
                    patient_infor: {
                        patient_name: `${runId} unknown list patient`,
                        dob: "1990-05-20",
                        gender: Gender.OTHER,
                    },
                },
                test_lists: ["UNKNOWN_HIS_CODE"],
            };

        await hisPost(app, "/api/test-requests/his", unknownCodePayload)
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toContain("Một số dịch vụ xét nghiệm không tồn tại");
            });
    });
});
