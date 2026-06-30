import bcrypt from "bcryptjs";
import express, { Express } from "express";
import mongoose from "mongoose";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { TestCatalogueModel } from "../../../modules/category-management/models/test-catalogue.model";
import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { DeviceModel } from "../../../modules/device-management/models/device.model";
import { SampleModel } from "../../../modules/sample-management/models/sample.model";
import { SampleTypeModel } from "../../../modules/sample-management/models/sample-type.model";
import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { UserModel } from "../../../modules/system-management/models/user.model";
import { TestIndexModel } from "../../../modules/test-index/models/test-index.model";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";

const env = validateEnv()!;
const runId = `master_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";

const cleanupFixtures = async () => {
    await Promise.all([
        TestRequestModel.deleteMany({
            "patient_infor.patient_name": new RegExp(`^${runId}`),
        }),
        SampleModel.deleteMany({ sample_code: new RegExp(`^${runId}`) }),
        TestListModel.deleteMany({ test_list_name: new RegExp(`^${runId}`) }),
        DeviceModel.deleteMany({ device_code: new RegExp(`^${runId}`) }),
        TestCatalogueModel.deleteMany({
            test_catalogue_name: new RegExp(`^${runId}`),
        }),
        TestIndexModel.deleteMany({ test_index_code: new RegExp(`^${runId}`) }),
        SampleTypeModel.deleteMany({
            $or: [
                { sample_type_code: new RegExp(`^${runId}`) },
                { type_name: new RegExp(`^${runId}`) },
            ],
        }),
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

    return { user, role };
};

const login = async (app: Express, username: string) => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ username, password })
        .expect(200);

    return response.body.accessToken as string;
};

const findCreatedItem = async (
    app: Express,
    token: string,
    path: string,
    search: string,
    predicate: (item: any) => boolean
) => {
    const response = await request(app)
        .get(path)
        .query({ search })
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

    expect(response.body.success).toBe(true);
    const item = response.body.data.find(predicate);
    expect(item).toBeDefined();
    return item;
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

describe("Master data chain E2E", () => {
    it("creates, reads, updates, and deletes SampleType -> TestIndex -> TestCatalogue -> TestList", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("chain_admin");
        const token = await login(app, admin.username);

        const sampleTypeCode = `${runId}_SERUM`;
        const sampleTypeName = `${runId} serum`;
        await request(app)
            .post("/api/sample-types")
            .set("Authorization", `Bearer ${token}`)
            .send({
                sample_type_code: sampleTypeCode,
                type_name: sampleTypeName,
                storage_conditions: "2-8C",
            })
            .expect(201)
            .expect((res) => {
                expect(res.body.message).toBe("Mẫu xét nghiệm đã được tạo");
            });

        const sampleType = await findCreatedItem(
            app,
            token,
            "/api/sample-types",
            sampleTypeCode,
            (item) => item.sample_type_code === sampleTypeCode
        );

        await request(app)
            .get(`/api/sample-types/${sampleType._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.body.data).toMatchObject({
                    _id: sampleType._id,
                    sample_type_code: sampleTypeCode,
                    type_name: sampleTypeName,
                });
            });

        const testIndexCode = `${runId}_GLU`;
        const testIndexName = `${runId} glucose`;
        await request(app)
            .post("/api/test-indices")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_index_code: testIndexCode,
                index_name: testIndexName,
                alias: "GLU",
            })
            .expect(201)
            .expect((res) => {
                expect(res.body.message).toBe("Chỉ số xét nghiệm đã được tạo");
            });

        const testIndex = await findCreatedItem(
            app,
            token,
            "/api/test-indices",
            testIndexCode,
            (item) => item.test_index_code === testIndexCode
        );

        const testCatalogueName = `${runId} biochemistry`;
        await request(app)
            .post("/api/test-catalogues")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_catalogue_name: testCatalogueName,
                description: "Biochemistry catalogue",
                status: true,
            })
            .expect(201)
            .expect((res) => {
                expect(res.body.message).toBe("Danh mục dịch vụ đã được tạo");
            });

        const testCatalogue = await findCreatedItem(
            app,
            token,
            "/api/test-catalogues",
            testCatalogueName,
            (item) => item.test_catalogue_name === testCatalogueName
        );

        expect(testCatalogue.test_catalogue_code).toEqual(expect.any(String));

        const testListName = `${runId} glucose panel`;
        await request(app)
            .post("/api/test-lists")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_list_name: testListName,
                description: "Initial glucose panel",
                sample_type: sampleType._id,
                test_catalogue: [testCatalogue._id],
                test_indices: [
                    {
                        test_index_id: testIndex._id,
                        unit: "mmol/L",
                        order: 1,
                        range_age: "adult",
                        ranges: {
                            female: "3.9-5.5",
                            male: "4.1-5.9",
                            normal_values: "3.9-5.9",
                        },
                    },
                ],
                near_appointment_hours: 2,
            })
            .expect(201)
            .expect((res) => {
                expect(res.body.message).toBe("Dịch vụ xét nghiệm đã được tạo");
            });

        const testList = await findCreatedItem(
            app,
            token,
            "/api/test-lists",
            testListName,
            (item) => item.test_list_name === testListName
        );

        expect(testList.test_list_code).toEqual(expect.any(String));
        expect(testList.sample_type).toMatchObject({
            _id: sampleType._id,
            type_name: sampleTypeName,
        });
        expect(testList.test_catalogue.map((item: any) => item._id)).toContain(
            testCatalogue._id
        );
        expect(testList.test_indices).toEqual([
            expect.objectContaining({
                test_index_id: testIndex._id,
                test_index_code: testIndexCode,
                index_name: testIndexName,
                unit: "mmol/L",
                order: 1,
            }),
        ]);

        await request(app)
            .put(`/api/test-lists/${testList._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                description: "Updated glucose panel",
                sample_type: sampleType._id,
                test_indices: [
                    {
                        test_index_id: testIndex._id,
                        unit: "mg/dL",
                        order: 1,
                        range_age: "adult",
                        ranges: {
                            normal_values: "70-99",
                        },
                    },
                ],
                far_appointment_days: 1,
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.message).toBe("Dịch vụ xét nghiệm đã được cập nhật");
            });

        await request(app)
            .get(`/api/test-lists/${testList._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.body.data).toMatchObject({
                    _id: testList._id,
                    description: "Updated glucose panel",
                    far_appointment_days: 1,
                });
                expect(res.body.data.near_appointment_hours).toBeUndefined();
                expect(res.body.data.test_indices[0]).toMatchObject({
                    test_index_code: testIndexCode,
                    index_name: testIndexName,
                    unit: "mg/dL",
                });
            });

        await request(app)
            .put(`/api/test-catalogues/${testCatalogue._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ description: "Updated catalogue", status: false })
            .expect(200);

        await request(app)
            .put(`/api/test-indices/${testIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ alias: "GLU_FASTING" })
            .expect(200);

        await request(app)
            .put(`/api/sample-types/${sampleType._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ storage_conditions: "Frozen" })
            .expect(200);

        await request(app)
            .delete(`/api/test-catalogues/${testCatalogue._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(409);

        await request(app)
            .delete(`/api/test-lists/${testList._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        await request(app)
            .delete(`/api/test-catalogues/${testCatalogue._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        await request(app)
            .delete(`/api/test-indices/${testIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        await request(app)
            .delete(`/api/sample-types/${sampleType._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);
    });

    it("rejects a TestList that has test indices without a sample type", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("validation_admin");
        const token = await login(app, admin.username);

        const testIndexCode = `${runId}_NO_SAMPLE_INDEX`;
        await request(app)
            .post("/api/test-indices")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_index_code: testIndexCode,
                index_name: `${runId} no sample index`,
            })
            .expect(201);

        const testIndex = await findCreatedItem(
            app,
            token,
            "/api/test-indices",
            testIndexCode,
            (item) => item.test_index_code === testIndexCode
        );

        const testCatalogueName = `${runId} validation catalogue`;
        await request(app)
            .post("/api/test-catalogues")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_catalogue_name: testCatalogueName,
                status: true,
            })
            .expect(201);

        const testCatalogue = await findCreatedItem(
            app,
            token,
            "/api/test-catalogues",
            testCatalogueName,
            (item) => item.test_catalogue_name === testCatalogueName
        );

        const response = await request(app)
            .post("/api/test-lists")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_list_name: `${runId} invalid missing sample type`,
                test_catalogue: [testCatalogue._id],
                test_indices: [
                    {
                        test_index_id: testIndex._id,
                        unit: "mmol/L",
                        order: 1,
                    },
                ],
                near_appointment_hours: 1,
            })
            .expect(400);

        expect(JSON.stringify(response.body)).toContain(
            "Phai co mau xet nghiem (sample_type) khi co chi so xet nghiem"
        );
    });

    it("rejects missing catalogue references on create and update", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("missing_ref_admin");
        const token = await login(app, admin.username);
        const missingCatalogueId = new mongoose.Types.ObjectId().toString();

        const missingCreateName = `${runId} missing catalogue create`;
        await request(app)
            .post("/api/test-lists")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_list_name: missingCreateName,
                test_catalogue: [missingCatalogueId],
                test_indices: [],
                near_appointment_hours: 1,
            })
            .expect(404);

        await expect(
            TestListModel.findOne({ test_list_name: missingCreateName })
        ).resolves.toBeNull();

        const testCatalogue = await TestCatalogueModel.create({
            test_catalogue_name: `${runId} valid catalogue`,
            created_by: admin._id,
        });
        const testList = await TestListModel.create({
            test_list_name: `${runId} existing list`,
            test_catalogue: [testCatalogue._id],
            near_appointment_hours: 1,
            created_by: admin._id,
        });
        await TestCatalogueModel.updateOne(
            { _id: testCatalogue._id },
            { $addToSet: { test_lists: testList._id } }
        );

        await request(app)
            .put(`/api/test-lists/${testList._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_catalogue: [
                    testCatalogue._id.toString(),
                    missingCatalogueId,
                ],
            })
            .expect(404);

        const unchangedTestList = await TestListModel.findById(testList._id).lean();
        expect(
            unchangedTestList?.test_catalogue.map((item) => item.toString())
        ).toEqual([testCatalogue._id.toString()]);
    });

    it("rejects deleting a test list used by a test request", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("used_list_admin");
        const token = await login(app, admin.username);

        const testCatalogue = await TestCatalogueModel.create({
            test_catalogue_name: `${runId} used catalogue`,
            created_by: admin._id,
        });
        const testList = await TestListModel.create({
            test_list_name: `${runId} used test list`,
            test_catalogue: [testCatalogue._id],
            near_appointment_hours: 1,
            created_by: admin._id,
        });
        await TestCatalogueModel.updateOne(
            { _id: testCatalogue._id },
            { $addToSet: { test_lists: testList._id } }
        );

        await TestRequestModel.create({
            doctor_infor: {
                doctor_name: "Dr Integrity",
                department: "Automation",
            },
            patient_infor: {
                patient_code: `${runId}_patient_code`,
                patient_name: `${runId} patient using test list`,
                dob: new Date("1990-01-01"),
                gender: Gender.OTHER,
            },
            test_lists: [
                {
                    test_list_name: testList.test_list_name,
                    test_list_code: testList.test_list_code,
                    status: TestRequestTestListStatus.WAITINGFORSAMPLING,
                    test_list: testList._id,
                    test_execution: [],
                },
            ],
            created_by: admin._id,
        });

        await request(app)
            .delete(`/api/test-lists/${testList._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(409);

        await expect(
            TestListModel.exists({ _id: testList._id })
        ).resolves.toBeTruthy();
    });

    it("protects referenced test indices and syncs test list index names", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("test_index_ref_admin");
        const token = await login(app, admin.username);

        const sampleType = await SampleTypeModel.create({
            sample_type_code: `${runId}_TI_REF_SAMPLE_TYPE`,
            type_name: `${runId} test index ref sample type`,
            storage_conditions: "2-8C",
            created_by: admin._id,
        });
        const testIndex = await TestIndexModel.create({
            test_index_code: `${runId}_TI_REF`,
            index_name: `${runId} referenced glucose`,
            created_by: admin._id,
        });
        const testCatalogue = await TestCatalogueModel.create({
            test_catalogue_name: `${runId} test index ref catalogue`,
            created_by: admin._id,
        });
        const testList = await TestListModel.create({
            test_list_name: `${runId} test index ref list`,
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
                },
            ],
            near_appointment_hours: 1,
            created_by: admin._id,
        });

        await request(app)
            .delete(`/api/test-indices/${testIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(409);

        await request(app)
            .put(`/api/test-indices/${testIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ test_index_code: `${runId}_TI_REF_NEW` })
            .expect(409);

        const newIndexName = `${runId} referenced glucose renamed`;
        await request(app)
            .put(`/api/test-indices/${testIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ index_name: newIndexName })
            .expect(200);

        const syncedTestList = await TestListModel.findById(testList._id).lean();
        expect(syncedTestList?.test_indices[0].index_name).toBe(newIndexName);
        await expect(TestIndexModel.findById(testIndex._id).lean()).resolves.toMatchObject({
            test_index_code: `${runId}_TI_REF`,
            index_name: newIndexName,
        });
    });

    it("rejects deleting a test index referenced by device config", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("test_index_device_admin");
        const token = await login(app, admin.username);

        const sampleType = await SampleTypeModel.create({
            sample_type_code: `${runId}_TI_DEVICE_SAMPLE_TYPE`,
            type_name: `${runId} test index device sample type`,
            storage_conditions: "2-8C",
            created_by: admin._id,
        });
        const testIndex = await TestIndexModel.create({
            test_index_code: `${runId}_TI_DEVICE`,
            index_name: `${runId} device glucose`,
            created_by: admin._id,
        });

        await DeviceModel.create({
            device_code: `${runId}_DEVICE`,
            device_name: `${runId} device`,
            device_protocol: "ASTM",
            sample_type: sampleType._id,
            workstation: new mongoose.Types.ObjectId(),
            device_test_indexes: [
                {
                    device_test_index: `${runId}_DEVICE_GLU`,
                    device_unit: "mmol/L",
                    convert_to: 1,
                    test_index: testIndex._id,
                },
            ],
            created_by: admin._id,
        });

        await request(app)
            .delete(`/api/test-indices/${testIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(409);

        await expect(
            TestIndexModel.exists({ _id: testIndex._id })
        ).resolves.toBeTruthy();
    });

    it("allows unreferenced test index code update and delete", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("test_index_free_admin");
        const token = await login(app, admin.username);

        const testIndex = await TestIndexModel.create({
            test_index_code: `${runId}_TI_FREE`,
            index_name: `${runId} free glucose`,
            created_by: admin._id,
        });

        await request(app)
            .put(`/api/test-indices/${testIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_index_code: `${runId}_TI_FREE_NEW`,
                index_name: `${runId} free glucose renamed`,
            })
            .expect(200);

        await expect(TestIndexModel.findById(testIndex._id).lean()).resolves.toMatchObject({
            test_index_code: `${runId}_TI_FREE_NEW`,
            index_name: `${runId} free glucose renamed`,
        });

        await request(app)
            .delete(`/api/test-indices/${testIndex._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        await expect(TestIndexModel.exists({ _id: testIndex._id })).resolves.toBeNull();
    });

    it("rejects deleting a sample type referenced by samples", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("sample_ref_admin");
        const token = await login(app, admin.username);

        const sampleType = await SampleTypeModel.create({
            sample_type_code: `${runId}_REFERENCED_SAMPLE_TYPE`,
            type_name: `${runId} referenced sample type`,
            storage_conditions: "2-8C",
            created_by: admin._id,
        });

        await SampleModel.create({
            sample_code: `${runId}_SAMPLE_REF`,
            sample_type: sampleType._id,
            created_by: admin._id,
        });

        await request(app)
            .delete(`/api/sample-types/${sampleType._id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(409);

        await expect(
            SampleTypeModel.exists({ _id: sampleType._id })
        ).resolves.toBeTruthy();
    });
});
