import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose, { Types } from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { TestRequestStatus } from "../../../enums/test-request.enum";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { TestResultStatus } from "../../../enums/test-result.enum";
import { TestCatalogueModel } from "../../../modules/category-management/models/test-catalogue.model";
import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { DeviceStatus } from "../../../modules/device-management/enums/device.enum";
import { DeviceModel } from "../../../modules/device-management/models/device.model";
import { SampleModel } from "../../../modules/sample-management/models/sample.model";
import { SampleTypeModel } from "../../../modules/sample-management/models/sample-type.model";
import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { UserModel } from "../../../modules/system-management/models/user.model";
import { PatientModel } from "../../../modules/test-request-management/models/patient.model";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";
import { TestResultModel } from "../../../modules/test-request-management/models/test-result.model";
import { TestIndexModel } from "../../../modules/test-index/models/test-index.model";

const env = validateEnv()!;
const runId = `result_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const createdUserIds = new Set<string>();
const createdSampleCodes = new Set<string>();

const cleanupFixtures = async () => {
    const trackedUserIds = Array.from(createdUserIds)
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));

    await Promise.all([
        TestResultModel.deleteMany({
            $or: [
                { created_by: { $in: trackedUserIds } },
                { sample_code: { $in: Array.from(createdSampleCodes) } },
            ],
        }),
        TestRequestModel.deleteMany({
            "patient_infor.patient_name": new RegExp(`^${runId}`),
        }),
        SampleModel.deleteMany({ created_by: { $in: trackedUserIds } }),
        PatientModel.deleteMany({ patient_name: new RegExp(`^${runId}`) }),
        TestListModel.deleteMany({ test_list_name: new RegExp(`^${runId}`) }),
        DeviceModel.deleteMany({ device_code: new RegExp(`^${runId}`) }),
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

const createResultFixture = async (createdBy: Types.ObjectId) => {
    const sampleType = await SampleTypeModel.create({
        sample_type_code: `${runId}_PLASMA`,
        type_name: `${runId} plasma`,
        storage_conditions: "2-8C",
        created_by: createdBy,
    });

    const altIndex = await TestIndexModel.create({
        test_index_code: `${runId}_ALT`,
        index_name: `${runId} ALT`,
        created_by: createdBy,
    });

    const astIndex = await TestIndexModel.create({
        test_index_code: `${runId}_AST`,
        index_name: `${runId} AST`,
        created_by: createdBy,
    });

    const testCatalogue = await TestCatalogueModel.create({
        test_catalogue_name: `${runId} chemistry result`,
        created_by: createdBy,
    });

    const testList = await TestListModel.create({
        test_list_name: `${runId} liver enzymes`,
        sample_type: sampleType._id,
        test_catalogue: [testCatalogue._id],
        test_indices: [
            {
                test_index_id: altIndex._id,
                test_index_code: altIndex.test_index_code,
                index_name: altIndex.index_name,
                unit: "U/L",
                order: 1,
                range_age: "adult",
                ranges: {
                    normal_values: "7-56",
                },
            },
            {
                test_index_id: astIndex._id,
                test_index_code: astIndex.test_index_code,
                index_name: astIndex.index_name,
                unit: "U/L",
                order: 2,
                range_age: "adult",
                ranges: {
                    normal_values: "10-40",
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
        device_code: `${runId}_RESULT_DEVICE`,
        device_protocol: "tcp_server",
        device_name: `${runId} result analyzer`,
        status: DeviceStatus.ACTIVE,
        sample_type: sampleType._id,
        workstation: new Types.ObjectId(),
        created_by: createdBy,
    });

    return { sampleType, altIndex, astIndex, testList, device };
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
                    doctor_name: "Dr Test Result",
                    department: "Biochemistry",
                    diagnostic: "Result lifecycle",
                },
                patient_infor: {
                    patient_name: patientName,
                    dob: "1993-06-21",
                    gender: Gender.OTHER,
                    phone: "0900000088",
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

describe("Test Result lifecycle E2E", () => {
    it("manually creates, updates, and approves test result values", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("result_admin");
        const token = await login(app, admin.username);
        const { altIndex, astIndex, testList, device } = await createResultFixture(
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

        await request(app)
            .post("/api/test-results")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_code: sampleCode,
                result_value: [
                    {
                        lis_lab_indicator_id: altIndex.test_index_code,
                        lab_indicator_value: "35",
                    },
                    {
                        lis_lab_indicator_id: astIndex.test_index_code,
                        lab_indicator_value: "28",
                    },
                ],
            })
            .expect(201)
            .expect((res) => {
                expect(res.body.message).toBe("Tạo kết quả xét nghiệm thành công");
            });

        const createdResult = await TestResultModel.findOne({
            sample_code: sampleCode,
        }).lean();
        const checkedRequest = await TestRequestModel.findById(
            testRequest._id
        ).lean();
        const linkedSample = await SampleModel.findById(sampleId).lean();

        expect(createdResult?.test_result_code).toMatch(/^TRS\d+$/);
        expect(createdResult?.status).toBe(TestResultStatus.IN_REVIEW);
        expect(createdResult?.status_logs.at(-1)).toContain(
            `${TestResultStatus.IN_REVIEW} - `
        );
        expect(createdResult?.result_value).toEqual([
            expect.objectContaining({
                lis_lab_indicator_id: altIndex.test_index_code,
                lab_indicator_value: "35",
                status: false,
            }),
            expect.objectContaining({
                lis_lab_indicator_id: astIndex.test_index_code,
                lab_indicator_value: "28",
                status: false,
            }),
        ]);
        expect(linkedSample?.test_result?.toString()).toBe(
            createdResult?._id.toString()
        );
        expect(checkedRequest?.test_lists[0].status).toBe(
            TestRequestTestListStatus.COMPLETED
        );
        expect(checkedRequest?.status).toBe(TestRequestStatus.PROCESSING);

        const listResponse = await request(app)
            .get("/api/test-results")
            .query({ search: sampleCode })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(listResponse.body.total).toBe(1);
        expect(listResponse.body.data[0]).toMatchObject({
            sample_code: sampleCode,
            test_request_id: testRequest._id,
            test_request_code: testRequest.test_request_code,
        });

        await request(app)
            .put(`/api/test-results/${createdResult?._id}/update-lab-indicators`)
            .set("Authorization", `Bearer ${token}`)
            .send([
                {
                    lis_lab_indicator_id: altIndex.test_index_code,
                    lab_indicator_value: "36",
                    status: false,
                },
            ])
            .expect(200)
            .expect((res) => {
                expect(res.body.message).toBe("Cập nhật các chỉ số thành công");
            });

        const editedResult = await TestResultModel.findById(
            createdResult?._id
        ).lean();
        const editedAlt = editedResult?.result_value.find(
            (item) => item.lis_lab_indicator_id === altIndex.test_index_code
        );
        const stillCheckedRequest = await TestRequestModel.findById(
            testRequest._id
        ).lean();

        expect(editedAlt).toMatchObject({
            lab_indicator_value: "36",
            status: false,
        });
        expect(editedAlt?.entered_by?.toString()).toBe(admin._id.toString());
        expect(editedAlt?.reviewed_by).toBeUndefined();
        expect(stillCheckedRequest?.test_lists[0].status).toBe(
            TestRequestTestListStatus.COMPLETED
        );
        expect(stillCheckedRequest?.status).toBe(TestRequestStatus.PROCESSING);

        await request(app)
            .put(`/api/test-results/${createdResult?._id}/update-lab-indicators`)
            .set("Authorization", `Bearer ${token}`)
            .send([
                {
                    lis_lab_indicator_id: altIndex.test_index_code,
                    lab_indicator_value: "36",
                    status: true,
                },
                {
                    lis_lab_indicator_id: astIndex.test_index_code,
                    lab_indicator_value: "28",
                    status: true,
                },
            ])
            .expect(200);

        const approvedResult = await TestResultModel.findById(
            createdResult?._id
        ).lean();
        const approvedRequest = await TestRequestModel.findById(
            testRequest._id
        ).lean();

        expect(
            approvedResult?.result_value.every((item) => item.status === true)
        ).toBe(true);
        expect(approvedResult?.status).toBe(TestResultStatus.REVIEWED);
        expect(
            approvedResult?.result_value.every(
                (item) => item.reviewed_by?.toString() === admin._id.toString()
            )
        ).toBe(true);
        expect(approvedRequest?.test_lists[0].status).toBe(
            TestRequestTestListStatus.APPROVED
        );
        expect(approvedRequest?.test_lists[0].status_logs.at(-1)).toContain(
            `${TestRequestTestListStatus.APPROVED} - `
        );
        expect(approvedRequest?.status).toBe(TestRequestStatus.COMPLETED);
        expect(approvedRequest?.status_logs.at(-1)).toContain(
            `${TestRequestStatus.COMPLETED} - `
        );

        await request(app)
            .put(`/api/test-results/${createdResult?._id}/update-lab-indicators`)
            .set("Authorization", `Bearer ${token}`)
            .send([
                {
                    lis_lab_indicator_id: altIndex.test_index_code,
                    lab_indicator_value: "37",
                },
            ])
            .expect(409);

        const detailsResponse = await request(app)
            .get(`/api/test-requests/${testRequest._id}/details`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(detailsResponse.body.data.test_results[0]).toMatchObject({
            test_list_name: testList.test_list_name,
            sample_code: sampleCode,
            test_result_id: createdResult?._id.toString(),
        });
        expect(detailsResponse.body.data.test_results[0].results).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    lis_lab_indicator_id: altIndex.test_index_code,
                    lab_indicator_value: "36",
                    reviewed_by: {
                        _id: admin._id.toString(),
                        username: admin.username,
                    },
                }),
                expect.objectContaining({
                    lis_lab_indicator_id: astIndex.test_index_code,
                    lab_indicator_value: "28",
                    reviewed_by: {
                        _id: admin._id.toString(),
                        username: admin.username,
                    },
                }),
            ])
        );
    });
});
