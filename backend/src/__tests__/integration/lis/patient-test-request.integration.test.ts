import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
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
import { PatientModel } from "../../../modules/test-request-management/models/patient.model";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";
import { TestIndexModel } from "../../../modules/test-index/models/test-index.model";

const env = validateEnv()!;
const runId = `ptr_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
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

const createTestListFixture = async (createdBy: Types.ObjectId) => {
    const sampleType = await SampleTypeModel.create({
        sample_type_code: `${runId}_BLOOD`,
        type_name: `${runId} blood`,
        storage_conditions: "2-8C",
        created_by: createdBy,
    });

    const testIndex = await TestIndexModel.create({
        test_index_code: `${runId}_HGB`,
        index_name: `${runId} hemoglobin`,
        created_by: createdBy,
    });

    const testCatalogue = await TestCatalogueModel.create({
        test_catalogue_name: `${runId} hematology`,
        description: "Patient test request E2E catalogue",
        created_by: createdBy,
    });

    const testList = await TestListModel.create({
        test_list_name: `${runId} complete blood count`,
        sample_type: sampleType._id,
        test_catalogue: [testCatalogue._id],
        test_indices: [
            {
                test_index_id: testIndex._id,
                test_index_code: testIndex.test_index_code,
                index_name: testIndex.index_name,
                unit: "g/dL",
                order: 1,
                range_age: "adult",
                ranges: {
                    normal_values: "12-16",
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

    return { sampleType, testIndex, testCatalogue, testList };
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

describe("Patient and Test Request E2E", () => {
    it("creates a patient through a test request and reads request details by id and sample code", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("ptr_admin");
        const token = await login(app, admin.username);
        const { sampleType, testList } = await createTestListFixture(admin._id);
        const patientName = `${runId} patient create`;

        await request(app)
            .post("/api/test-requests")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request: {
                    doctor_infor: {
                        doctor_name: "Dr Patient Request",
                        department: "Internal Medicine",
                        doctoral_degree: "MD",
                        diagnostic: "Routine evaluation",
                    },
                    patient_infor: {
                        patient_name: patientName,
                        dob: "1992-03-14",
                        gender: Gender.FEMALE,
                        address: "123 Test Street",
                        phone: "0900000001",
                        height: 165,
                        weight: 55,
                    },
                    priority: TestRequestPriority.LEVEL_1,
                },
                test_lists: [testList._id.toString()],
            })
            .expect(201)
            .expect((res) => {
                expect(res.body).toMatchObject({
                    success: true,
                    message: "Chỉ định xét nghiệm đã được tạo thành công",
                });
            });

        const listResponse = await request(app)
            .get("/api/test-requests")
            .query({ search: patientName })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(listResponse.body.success).toBe(true);
        expect(listResponse.body.total).toBe(1);

        const listedRequest = listResponse.body.data[0];
        expect(listedRequest).toMatchObject({
            priority: TestRequestPriority.LEVEL_1,
            status: 1,
            doctor_infor: {
                doctor_name: "Dr Patient Request",
                department: "Internal Medicine",
                diagnostic: "Routine evaluation",
            },
            patient_infor: {
                patient_name: patientName,
                gender: Gender.FEMALE,
                address: "123 Test Street",
                phone: "0900000001",
            },
        });
        expect(listedRequest.test_request_code).toMatch(/^TR\d+$/);
        expect(listedRequest.patient_infor.patient_code).toMatch(/^PT\d+$/);
        expect(listedRequest.test_lists).toHaveLength(1);
        expect(listedRequest.test_lists[0]).toMatchObject({
            test_list_name: testList.test_list_name,
            test_list_code: testList.test_list_code,
            status: TestRequestTestListStatus.WAITINGFORSAMPLING,
        });
        expect(listedRequest.test_lists[0].test_execution[0].sample_code).toMatch(/^\d+$/);

        const patientResponse = await request(app)
            .get(`/api/patients/code/${listedRequest.patient_infor.patient_code}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(patientResponse.body.data).toMatchObject({
            patient_code: listedRequest.patient_infor.patient_code,
            patient_name: patientName,
            gender: Gender.FEMALE,
            address: "123 Test Street",
            phone: "0900000001",
        });

        const getResponse = await request(app)
            .get(`/api/test-requests/${listedRequest._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(getResponse.body.data).toMatchObject({
            _id: listedRequest._id,
            test_request_code: listedRequest.test_request_code,
            patient_infor: {
                patient_code: listedRequest.patient_infor.patient_code,
                patient_name: patientName,
            },
        });
        expect(getResponse.body.data.test_lists[0].test_execution[0]).toMatchObject({
            sample_code: listedRequest.test_lists[0].test_execution[0].sample_code,
        });

        const detailsResponse = await request(app)
            .get(`/api/test-requests/${listedRequest._id}/details`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(detailsResponse.body.data.test_request).toMatchObject({
            _id: listedRequest._id,
            test_request_code: listedRequest.test_request_code,
            patient_infor: {
                patient_code: listedRequest.patient_infor.patient_code,
                patient_name: patientName,
            },
        });
        expect(detailsResponse.body.data.sample_collection).toEqual([]);
        expect(detailsResponse.body.data.sample_analysis).toEqual([]);
        expect(detailsResponse.body.data.test_results).toEqual([
            expect.objectContaining({
                test_list_name: testList.test_list_name,
                sample_code: listedRequest.test_lists[0].test_execution[0].sample_code,
                sample_type: sampleType.type_name,
                test_result_id: null,
                results: [
                    expect.objectContaining({
                        lis_lab_indicator_id: `${runId}_HGB`,
                        lab_indicator_value: null,
                        unit: "g/dL",
                        range_age: "adult",
                        ranges: {
                            normal_values: "12-16",
                        },
                    }),
                ],
            }),
        ]);

        const sampleCode = listedRequest.test_lists[0].test_execution[0].sample_code;
        const sampleDetailsResponse = await request(app)
            .get(`/api/test-requests/sample/${sampleCode}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(sampleDetailsResponse.body.data.test_request).toMatchObject({
            _id: listedRequest._id,
            test_request_code: listedRequest.test_request_code,
            sample_code: sampleCode,
            patient_infor: {
                patient_code: listedRequest.patient_infor.patient_code,
                patient_name: patientName,
            },
        });
        expect(sampleDetailsResponse.body.data.test_request.sample_type_id).toBe(
            sampleType._id.toString()
        );
    });

    it("reuses an existing patient when creating a new test request by patient_code", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("reuse_admin");
        const token = await login(app, admin.username);
        const { testList } = await createTestListFixture(admin._id);
        const existingPatient = await PatientModel.create({
            patient_name: `${runId} existing patient`,
            dob: new Date("1988-01-20"),
            gender: Gender.MALE,
            address: "Old Address",
            phone: "0900000002",
            created_by: admin._id,
        });

        await request(app)
            .post("/api/test-requests")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request: {
                    doctor_infor: {
                        doctor_name: "Dr Reuse",
                        department: "Emergency",
                        diagnostic: "Follow-up",
                    },
                    patient_infor: {
                        patient_code: existingPatient.patient_code,
                        address: "Updated Address",
                    },
                },
                test_lists: [testList._id.toString()],
            })
            .expect(201);

        const patientResponse = await request(app)
            .get(`/api/patients/code/${existingPatient.patient_code}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(patientResponse.body.data).toMatchObject({
            patient_code: existingPatient.patient_code,
            patient_name: existingPatient.patient_name,
            gender: Gender.MALE,
            address: "Updated Address",
            phone: "0900000002",
        });

        const listResponse = await request(app)
            .get("/api/test-requests")
            .query({ search: existingPatient.patient_code })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(listResponse.body.total).toBe(1);
        expect(listResponse.body.data[0].patient_infor).toMatchObject({
            patient_code: existingPatient.patient_code,
            patient_name: existingPatient.patient_name,
            address: "Updated Address",
        });
    });
});
