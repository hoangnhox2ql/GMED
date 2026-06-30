import { Types } from "mongoose";
import request from "supertest";

import { Gender } from "../../enums/gender.enum";
import { createApp } from "../helpers/app";
import { createSuperAdmin, login } from "../helpers/auth";
import { cleanupByRunId } from "../helpers/cleanup";
import { connectTestDb, disconnectTestDb } from "../helpers/db";
import { createTestRequestFixture } from "../helpers/factories/lis.factory";
import { TestResultStatus } from "../../enums/test-result.enum";
import { TestCatalogueModel } from "../../modules/category-management/models/test-catalogue.model";
import { TestListModel } from "../../modules/category-management/models/test-list.model";
import { DeviceStatus } from "../../modules/device-management/enums/device.enum";
import { KeyStatus } from "../../modules/device-management/enums/key.enum";
import { DeviceModel } from "../../modules/device-management/models/device.model";
import { KeyModel } from "../../modules/device-management/models/key.model";
import { WorkstationModel } from "../../modules/device-management/models/workstation.model";
import { SampleTypeModel } from "../../modules/sample-management/models/sample-type.model";
import { TestIndexModel } from "../../modules/test-index/models/test-index.model";
import { TestResultModel } from "../../modules/test-request-management/models/test-result.model";

const runId = `console_key_smoke_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2)}`;

const createdUserIds = new Set<string>();
const createdSampleCodes = new Set<string>();

beforeAll(connectTestDb);

afterAll(async () => {
    await TestResultModel.deleteMany({
        sample_code: { $in: Array.from(createdSampleCodes) },
    });
    await cleanupByRunId(runId, { createdUserIds });
    await disconnectTestDb();
});

describe("Console key flow smoke", () => {
    it("returns raw keys once, masks key lists, binds workstations, and blocks cross-workstation device traffic", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin(runId, "console_key");
        createdUserIds.add(admin._id.toString());
        const token = await login(app, admin.username);

        const createKeyResponse = await request(app)
            .post("/api/keys")
            .set("Authorization", `Bearer ${token}`)
            .send({ quantity: 2 })
            .expect(201);

        const [keyA, keyB] = createKeyResponse.body.data;
        expect(keyA.key_value).toEqual(expect.any(String));
        expect(keyA.key_value).not.toContain("...");
        expect(keyB.key_value).toEqual(expect.any(String));
        expect(keyB.key_value).not.toContain("...");

        const listKeysResponse = await request(app)
            .get("/api/keys")
            .query({ search: keyA.key_value.slice(0, 8) })
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        const listedKeyA = listKeysResponse.body.data.find(
            (key: any) => key._id === keyA._id
        );
        expect(listedKeyA).toBeDefined();
        expect(listedKeyA.key_value).toContain("...");
        expect(listedKeyA.key_value).not.toBe(keyA.key_value);
        expect(listedKeyA.key_hash).toBeUndefined();

        const workstationAResponse = await request(app)
            .post("/api/console/workstations")
            .set("api-key", keyA.key_value)
            .send({
                name: `${runId} workstation A`,
                workstation_link: `http://127.0.0.1:19101/${runId}`,
            })
            .expect(201);

        const workstationBResponse = await request(app)
            .post("/api/console/workstations")
            .set("api-key", keyB.key_value)
            .send({
                name: `${runId} workstation B`,
                workstation_link: `http://127.0.0.1:19102/${runId}`,
            })
            .expect(201);

        const workstationAId = workstationAResponse.body.data._id;
        const workstationBId = workstationBResponse.body.data._id;
        const storedKeyA = await KeyModel.findById(keyA._id).lean();
        expect(storedKeyA).toMatchObject({
            status: KeyStatus.USED,
        });
        expect(storedKeyA?.assigned_workstation?.toString()).toBe(
            workstationAId
        );
        expect(storedKeyA?.key_hash).toBeDefined();
        expect(storedKeyA?.key_value).toContain("...");
        expect(storedKeyA?.key_value).not.toBe(keyA.key_value);

        await request(app)
            .post("/api/console/workstations")
            .set("api-key", keyA.key_value)
            .send({
                name: `${runId} workstation reused`,
                workstation_link: `http://127.0.0.1:19103/${runId}`,
            })
            .expect(401);

        const sampleType = await SampleTypeModel.create({
            sample_type_code: `${runId}_SERUM`,
            type_name: `${runId} serum`,
            storage_conditions: "2-8C",
            created_by: admin._id,
        });

        const glucoseIndex = await TestIndexModel.create({
            test_index_code: `${runId}_GLU`,
            index_name: `${runId} glucose`,
            created_by: admin._id,
        });

        const testCatalogue = await TestCatalogueModel.create({
            test_catalogue_name: `${runId} chemistry`,
            created_by: admin._id,
        });

        const testList = await TestListModel.create({
            test_list_name: `${runId} glucose`,
            sample_type: sampleType._id,
            test_catalogue: [testCatalogue._id],
            test_indices: [
                {
                    test_index_id: glucoseIndex._id,
                    test_index_code: glucoseIndex.test_index_code,
                    index_name: glucoseIndex.index_name,
                    unit: "mmol/L",
                    order: 1,
                    ranges: {
                        normal_values: "3.9-5.5",
                    },
                },
            ],
            near_appointment_hours: 1,
            created_by: admin._id,
        });

        await TestCatalogueModel.updateOne(
            { _id: testCatalogue._id },
            { $addToSet: { test_lists: testList._id } }
        );

        const createDevice = async (
            suffix: "A" | "B",
            workstationId: string,
            port: number
        ) => {
            const device = await DeviceModel.create({
                device_code: `${runId}_ANALYZER_${suffix}`,
                device_protocol: "ASTM",
                device_name: `${runId} analyzer ${suffix}`,
                status: DeviceStatus.ACTIVE,
                technical_link: {
                    tcp_client: {
                        ip_address: "127.0.0.1",
                        port,
                    },
                },
                sample_type: sampleType._id,
                workstation: new Types.ObjectId(workstationId),
                device_test_indexes: [
                    {
                        device_test_index: "GLU_MACHINE",
                        device_unit: "mg/dL",
                        convert_to: 0.0555,
                        status: true,
                        test_index: glucoseIndex._id,
                    },
                ],
                created_by: admin._id,
            });

            await WorkstationModel.updateOne(
                { _id: workstationId },
                { $addToSet: { devices: device._id } }
            );

            return device;
        };

        const deviceA = await createDevice("A", workstationAId, 19111);
        const deviceB = await createDevice("B", workstationBId, 19112);

        const testRequest = await createTestRequestFixture(
            app,
            token,
            testList._id.toString(),
            `${runId} patient`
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
            .send({
                devices: [deviceA._id.toString(), deviceB._id.toString()],
            })
            .expect(200);

        await request(app)
            .post("/api/console/device-test-index")
            .set("api-key", keyA.key_value)
            .send({
                barcode_id: sampleCode,
                analyzer_code: deviceA.device_code,
            })
            .expect(200)
            .expect((res) => {
                expect(res.body.data).toEqual({
                    lis_lab_indicator: ["GLU_MACHINE"],
                });
            });

        await request(app)
            .post("/api/console/device-test-index")
            .set("api-key", keyA.key_value)
            .send({
                barcode_id: sampleCode,
                analyzer_code: deviceB.device_code,
            })
            .expect(403);

        await request(app)
            .post("/api/console/test-results")
            .set("api-key", keyA.key_value)
            .send({
                check: false,
                results: {
                    barcode: sampleCode,
                    device_code: deviceA.device_code,
                    data: [
                        {
                            lis_lab_indicator_id: "GLU_MACHINE",
                            lab_indicator_value: "96",
                        },
                    ],
                },
            })
            .expect(201);

        const resultBeforeCrossWorkstationAttempt =
            await TestResultModel.findOne({
                sample_code: sampleCode,
            }).lean();
        expect(resultBeforeCrossWorkstationAttempt).toMatchObject({
            status: TestResultStatus.IN_REVIEW,
        });
        expect(resultBeforeCrossWorkstationAttempt?.device_value).toHaveLength(1);

        await request(app)
            .post("/api/console/test-results")
            .set("api-key", keyA.key_value)
            .send({
                check: false,
                results: {
                    barcode: sampleCode,
                    device_code: deviceB.device_code,
                    data: [
                        {
                            lis_lab_indicator_id: "GLU_MACHINE",
                            lab_indicator_value: "101",
                        },
                    ],
                },
            })
            .expect(403);

        const resultAfterCrossWorkstationAttempt = await TestResultModel.findOne(
            {
                sample_code: sampleCode,
            }
        ).lean();
        expect(resultAfterCrossWorkstationAttempt?.device_value).toHaveLength(1);
        expect(resultAfterCrossWorkstationAttempt?.device_value[0]).toMatchObject(
            {
                lab_indicator_value: "96",
            }
        );

        const updatedKeyB = await KeyModel.findById(keyB._id).lean();
        expect(updatedKeyB?.assigned_workstation?.toString()).toBe(
            workstationBId
        );
    });
});
