import request from "supertest";
import { Types } from "mongoose";

import { TestRequestPriority } from "../../../enums/test-request.enum";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { TestCatalogueModel } from "../../../modules/category-management/models/test-catalogue.model";
import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { SampleModel } from "../../../modules/sample-management/models/sample.model";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";
import { createApp } from "../../helpers/app";
import { createSuperAdmin, login } from "../../helpers/auth";
import { cleanupByRunId } from "../../helpers/cleanup";
import { connectTestDb, disconnectTestDb } from "../../helpers/db";
import { createTestListFixture } from "../../helpers/factories/master-data.factory";
import { createTestRequestFixture } from "../../helpers/factories/lis.factory";

const runId = `request_update_${Date.now()}_${Math.random().toString(36).slice(2)}`;

beforeAll(connectTestDb);
beforeEach(async () => cleanupByRunId(runId));
afterEach(async () => cleanupByRunId(runId));
afterAll(async () => {
    await cleanupByRunId(runId);
    await disconnectTestDb();
});

describe("Test request update integration", () => {
    it("updates request details and cancels a test list", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "request_update_admin");
        const token = await login(app, user.username);
        const { testList } = await createTestListFixture(
            runId,
            user._id,
            "REQUEST_UPDATE"
        );
        const testRequest = await createTestRequestFixture(
            app,
            token,
            testList._id.toString(),
            `${runId} request update patient`
        );

        await request(app)
            .put(`/api/test-requests/${testRequest._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request: {
                    doctor_infor: {
                        diagnostic: "Updated diagnostic",
                    },
                    patient_infor: {
                        address: "Updated request address",
                    },
                    priority: TestRequestPriority.EMERGENCY,
                },
            })
            .expect(200);

        const updatedRequest = await TestRequestModel.findById(testRequest._id).lean();
        expect(updatedRequest?.doctor_infor.diagnostic).toBe("Updated diagnostic");
        expect(updatedRequest?.patient_infor.address).toBe("Updated request address");
        expect(updatedRequest?.priority).toBe(TestRequestPriority.EMERGENCY);

        await request(app)
            .post("/api/test-requests/cancel-test-list")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request_id: testRequest._id,
                test_list_id: testList._id.toString(),
            })
            .expect(200);

        const canceledRequest = await TestRequestModel.findById(testRequest._id).lean();
        expect(canceledRequest?.test_lists[0].status).toBe(
            TestRequestTestListStatus.CANCELED
        );
    });

    it("adds test lists while reusing samples by sample type", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "request_add_admin");
        const token = await login(app, user.username);
        const firstFixture = await createTestListFixture(
            runId,
            user._id,
            "REQUEST_ADD_FIRST"
        );
        const sameTypeCatalogue = await TestCatalogueModel.create({
            test_catalogue_name: `${runId} same type catalogue`,
            created_by: user._id,
        });
        const sameTypeTestList = await TestListModel.create({
            test_list_name: `${runId} same sample type test list`,
            sample_type: firstFixture.sampleType._id,
            test_catalogue: [sameTypeCatalogue._id],
            test_indices: [
                {
                    test_index_id: firstFixture.testIndex._id,
                    test_index_code: firstFixture.testIndex.test_index_code,
                    index_name: firstFixture.testIndex.index_name,
                    unit: "U/L",
                    order: 1,
                    ranges: { normal_values: "7-56" },
                },
            ],
            near_appointment_hours: 1,
            created_by: user._id,
        });
        await TestCatalogueModel.updateOne(
            { _id: sameTypeCatalogue._id },
            { $push: { test_lists: sameTypeTestList._id } }
        );
        const differentFixture = await createTestListFixture(
            runId,
            user._id,
            "REQUEST_ADD_DIFFERENT"
        );
        const testRequest = await createTestRequestFixture(
            app,
            token,
            firstFixture.testList._id.toString(),
            `${runId} request add patient`
        );

        const beforeRequest = await TestRequestModel.findById(testRequest._id).lean();
        const originalSampleCode =
            beforeRequest?.test_lists[0].test_execution[0].sample_code;
        const sampleCountBefore = await SampleModel.countDocuments({
            created_by: user._id,
        });

        await request(app)
            .put(`/api/test-requests/${testRequest._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_lists: [
                    firstFixture.testList._id.toString(),
                    sameTypeTestList._id.toString(),
                    differentFixture.testList._id.toString(),
                ],
            })
            .expect(200);

        const updatedRequest = await TestRequestModel.findById(testRequest._id).lean();
        const sampleCountAfter = await SampleModel.countDocuments({
            created_by: user._id,
        });
        const sameTypeEntry = updatedRequest?.test_lists.find(
            (entry) => entry.test_list.toString() === sameTypeTestList._id.toString()
        );
        const differentTypeEntry = updatedRequest?.test_lists.find(
            (entry) =>
                entry.test_list.toString() === differentFixture.testList._id.toString()
        );

        expect(updatedRequest?.test_lists).toHaveLength(3);
        expect(sampleCountAfter).toBe(sampleCountBefore + 1);
        expect(sameTypeEntry?.test_execution[0].sample_code).toBe(originalSampleCode);
        expect(differentTypeEntry?.test_execution[0].sample_code).toBeDefined();
        expect(differentTypeEntry?.test_execution[0].sample_code).not.toBe(
            originalSampleCode
        );
    });

    it("rejects missing test list additions and preserves the request", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "request_missing_admin");
        const token = await login(app, user.username);
        const { testList } = await createTestListFixture(
            runId,
            user._id,
            "REQUEST_MISSING"
        );
        const testRequest = await createTestRequestFixture(
            app,
            token,
            testList._id.toString(),
            `${runId} request missing patient`
        );
        const missingId = new Types.ObjectId().toString();

        await request(app)
            .put(`/api/test-requests/${testRequest._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_lists: [testList._id.toString(), missingId],
            })
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toContain(
                    "Một số dịch vụ xét nghiệm không tồn tại"
                );
            });

        const unchangedRequest = await TestRequestModel.findById(testRequest._id).lean();
        expect(unchangedRequest?.test_lists).toHaveLength(1);
        expect(unchangedRequest?.test_lists[0].test_list.toString()).toBe(
            testList._id.toString()
        );
    });

    it("does not remove sampled test lists", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "request_sampled_admin");
        const token = await login(app, user.username);
        const { testList } = await createTestListFixture(
            runId,
            user._id,
            "REQUEST_SAMPLED"
        );
        const testRequest = await createTestRequestFixture(
            app,
            token,
            testList._id.toString(),
            `${runId} request sampled patient`
        );
        await TestRequestModel.updateOne(
            { _id: testRequest._id, "test_lists.test_list": testList._id },
            {
                $set: {
                    "test_lists.$.status": TestRequestTestListStatus.SAMPLED,
                },
            }
        );

        await request(app)
            .put(`/api/test-requests/${testRequest._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ test_lists: [] })
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toContain(
                    "Không thể xóa các dịch vụ xét nghiệm đã được lấy mẫu"
                );
            });

        const unchangedRequest = await TestRequestModel.findById(testRequest._id).lean();
        expect(unchangedRequest?.test_lists).toHaveLength(1);
        expect(unchangedRequest?.test_lists[0].status).toBe(
            TestRequestTestListStatus.SAMPLED
        );
    });

    it("blocks request detail updates when a test list is completed", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "request_completed_admin");
        const token = await login(app, user.username);
        const { testList } = await createTestListFixture(
            runId,
            user._id,
            "REQUEST_COMPLETED"
        );
        const testRequest = await createTestRequestFixture(
            app,
            token,
            testList._id.toString(),
            `${runId} request completed patient`
        );
        await TestRequestModel.updateOne(
            { _id: testRequest._id, "test_lists.test_list": testList._id },
            {
                $set: {
                    "test_lists.$.status": TestRequestTestListStatus.COMPLETED,
                },
            }
        );

        await request(app)
            .put(`/api/test-requests/${testRequest._id}`)
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request: {
                    patient_infor: {
                        address: "Should not persist",
                    },
                },
            })
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toContain(
                    "Không thể cập nhật thông tin khi có dịch vụ xét nghiệm đã hoàn thành"
                );
            });

        const unchangedRequest = await TestRequestModel.findById(testRequest._id).lean();
        expect(unchangedRequest?.patient_infor.address).not.toBe(
            "Should not persist"
        );
    });

    it("rejects invalid cancel-test-list targets and repeated cancel requests", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "request_cancel_admin");
        const token = await login(app, user.username);
        const { testList } = await createTestListFixture(
            runId,
            user._id,
            "REQUEST_CANCEL"
        );
        const testRequest = await createTestRequestFixture(
            app,
            token,
            testList._id.toString(),
            `${runId} request cancel patient`
        );

        await request(app)
            .post("/api/test-requests/cancel-test-list")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request_id: testRequest._id,
                test_list_id: testList._id.toString(),
            })
            .expect(200);

        await request(app)
            .post("/api/test-requests/cancel-test-list")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request_id: testRequest._id,
                test_list_id: testList._id.toString(),
            })
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toContain("Xét nghiệm đã được hủy trước đó");
            });

        await request(app)
            .post("/api/test-requests/cancel-test-list")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request_id: new Types.ObjectId().toString(),
                test_list_id: testList._id.toString(),
            })
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toContain("Không tìm thấy chỉ định xét nghiệm");
            });

        await request(app)
            .post("/api/test-requests/cancel-test-list")
            .set("Authorization", `Bearer ${token}`)
            .send({
                test_request_id: testRequest._id,
                test_list_id: new Types.ObjectId().toString(),
            })
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toContain("Không tìm thấy danh sách xét nghiệm");
            });
    });
});
