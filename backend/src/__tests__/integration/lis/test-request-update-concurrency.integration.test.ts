import request from "supertest";

import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";
import { createApp } from "../../helpers/app";
import { createSuperAdmin, login } from "../../helpers/auth";
import { cleanupByRunId } from "../../helpers/cleanup";
import { connectTestDb, disconnectTestDb } from "../../helpers/db";
import { createTestListFixture } from "../../helpers/factories/master-data.factory";
import { createTestRequestFixture } from "../../helpers/factories/lis.factory";

const runId = `updatetr_concurrency_${Date.now()}`;

beforeAll(connectTestDb);
afterAll(async () => {
    await cleanupByRunId(runId);
    await disconnectTestDb();
});

/**
 * updateTestRequest runs its modifications inside a transaction, so two
 * concurrent requests adding the same test list write-conflict on the shared
 * test-request document: exactly one commits and the other aborts. This guards
 * that invariant (no duplicate test-list entry) against a future change that
 * might drop the transaction.
 */
describe("updateTestRequest concurrency", () => {
    it("never adds a duplicate test-list entry under concurrent updates", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "updatetr_conc_admin");
        const token = await login(app, user.username);
        const first = await createTestListFixture(runId, user._id, "CONC_FIRST");
        const second = await createTestListFixture(runId, user._id, "CONC_SECOND");
        const testRequest = await createTestRequestFixture(
            app,
            token,
            first.testList._id.toString(),
            `${runId} concurrency patient`
        );

        const body = {
            test_lists: [
                first.testList._id.toString(),
                second.testList._id.toString(),
            ],
        };
        const put = () =>
            request(app)
                .put(`/api/test-requests/${testRequest._id}`)
                .set("Authorization", `Bearer ${token}`)
                .send(body);

        const results = await Promise.allSettled([put(), put()]);
        const succeeded = results.filter(
            (r) => r.status === "fulfilled" && r.value.status === 200
        ).length;

        const updated = await TestRequestModel.findById(testRequest._id).lean();
        const secondCount = (updated?.test_lists ?? []).filter(
            (e: any) => e.test_list.toString() === second.testList._id.toString()
        ).length;

        expect(secondCount).toBe(1);
        expect(succeeded).toBeGreaterThanOrEqual(1);
    });
});
