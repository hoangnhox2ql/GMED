import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { KeyModel } from "../../../modules/device-management/models/key.model";
import { PermissionModel } from "../../../modules/system-management/models/permission.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { AccessHistoryService } from "../../../modules/system-management/services/access-history.service";
import { createApp } from "../../helpers/app";
import { createSuperAdmin, login } from "../../helpers/auth";
import { cleanupByRunId } from "../../helpers/cleanup";
import { connectTestDb, disconnectTestDb } from "../../helpers/db";
import request from "supertest";

const runId = `system_extra_${Date.now()}_${Math.random().toString(36).slice(2)}`;

const waitForAccessHistory = async (filter: Record<string, any>) => {
    for (let attempt = 0; attempt < 10; attempt++) {
        const history = await AccessHistoryModel.findOne(filter)
            .sort({ created_at: -1 })
            .lean();
        if (history) return history;
        await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return null;
};

beforeAll(connectTestDb);
beforeEach(async () => cleanupByRunId(runId));
afterEach(async () => cleanupByRunId(runId));
afterAll(async () => {
    await cleanupByRunId(runId);
    await disconnectTestDb();
});

describe("System key and access-history integration", () => {
    it("covers key-level config CRUD, access history, and CSV exports", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "system_admin");
        const token = await login(app, user.username);
        const loginHistory = await waitForAccessHistory({
            api: "/api/auth/login",
            http_method: "POST",
        });
        expect(loginHistory?.actor_type).toBe("anonymous");
        expect(loginHistory?.miscellany?.request_body).toEqual({ redacted: true });

        const configKey = `${runId}_custom_config`;
        await request(app)
            .post(`/api/config/${configKey}`)
            .set("Authorization", `Bearer ${token}`)
            .send({ value: "custom-value" })
            .expect(200)
            .expect((res) => {
                expect(res.body).toMatchObject({
                    key: configKey,
                    value: "custom-value",
                });
            });

        const configAccessHistory = await waitForAccessHistory({
            api: "/api/config/:key",
            http_method: "POST",
        });
        expect(configAccessHistory?.miscellany?.request_body).toEqual({
            redacted: true,
        });
        expect(JSON.stringify(configAccessHistory)).not.toContain("custom-value");

        await request(app)
            .get(`/api/config/${configKey}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.body.value).toBe("custom-value");
            });

        await request(app)
            .delete(`/api/config/${configKey}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(204);

        await AccessHistoryModel.create({
            username: `${runId}_history_user`,
            api: "/api/test",
            http_method: "GET",
            ip_address: "127.0.0.1",
            miscellany: { status: 200, message: "ok" },
        });
        await AccessHistoryModel.create([
            {
                username: `${runId}_history_config`,
                api: "/api/config/hisEndpoint",
                http_method: "POST",
                ip_address: "127.0.0.1",
                miscellany: {
                    status: 200,
                    message: "ok",
                    request_body: {
                        value: "http://old-secret.local",
                    },
                },
            },
            {
                username: `${runId}_history_query`,
                api: `/api/users?search=${runId}_sensitive_query`,
                http_method: "GET",
                ip_address: "127.0.0.1",
                miscellany: {
                    status: 200,
                    message: "ok",
                },
            },
            {
                username: `${runId}_history_user_body`,
                api: "/api/users",
                http_method: "POST",
                ip_address: "127.0.0.1",
                miscellany: {
                    status: 201,
                    message: "ok",
                    request_body: {
                        detail_user: {
                            name: "Sensitive User",
                            address: "Sensitive Address",
                        },
                    },
                },
            },
        ]);

        const accessHistoryService = new AccessHistoryService();
        const dryRunResult = await accessHistoryService.redactSensitiveRequestBodies({
            dryRun: true,
            batchSize: 1,
            apiPrefix: "/api/config",
        });
        expect(dryRunResult.scanned).toBeGreaterThanOrEqual(1);
        expect(dryRunResult.updated).toBeGreaterThanOrEqual(1);

        const rawConfigHistoryAfterDryRun = await AccessHistoryModel.findOne({
            username: `${runId}_history_config`,
        }).lean();
        expect(JSON.stringify(rawConfigHistoryAfterDryRun)).toContain("http://old-secret.local");

        const cleanupResult = await accessHistoryService.redactSensitiveRequestBodies({
            batchSize: 1,
        });
        expect(cleanupResult.updated).toBeGreaterThanOrEqual(3);

        const normalizedQueryHistory = await AccessHistoryModel.findOne({
            username: `${runId}_history_query`,
        }).lean();
        expect(normalizedQueryHistory?.api).toBe("/api/users");

        await request(app)
            .get("/api/access-history")
            .query({ search: `${runId}_history_user` })
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.body.success).toBe(true);
                expect(res.body.total).toBeGreaterThanOrEqual(1);
                expect(JSON.stringify(res.body)).not.toContain("http://old-secret.local");
                expect(JSON.stringify(res.body)).not.toContain("Sensitive Address");
            });

        const accessHistorySearchAudit = await waitForAccessHistory({
            api: "/api/access-history",
            username: user.username,
            http_method: "GET",
        });
        expect(accessHistorySearchAudit?.miscellany?.query_fields).toContain("search");
        expect(JSON.stringify(accessHistorySearchAudit)).not.toContain(`${runId}_history_user`);

        await request(app)
            .get("/api/users")
            .query({ status: "not-bool" })
            .set("Authorization", `Bearer ${token}`)
            .expect(400);

        const permission = await PermissionModel.create({
            name: `${runId}_csv_permission`,
            description: "CSV permission",
            status: true,
        });
        await RoleModel.create({
            name: `${runId}_csv_role`,
            permissions: [permission._id],
            status: true,
        });

        await request(app)
            .get("/api/permissions/export-csv")
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.text).toContain(`${runId}_csv_permission`);
            });

        await request(app)
            .get("/api/roles/export-csv")
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.text).toContain(`${runId}_csv_role`);
            });
    });

    it("covers key management create/list/extend/delete", async () => {
        const app = createApp();
        const { user } = await createSuperAdmin(runId, "key_admin");
        const token = await login(app, user.username);

        const createResponse = await request(app)
            .post("/api/keys")
            .set("Authorization", `Bearer ${token}`)
            .send({ quantity: 2 })
            .expect(201);

        expect(createResponse.body.success).toBe(true);
        expect(createResponse.body.data).toHaveLength(2);

        const keyId = createResponse.body.data[0]._id;
        const keyValue = createResponse.body.data[0].key_value;
        const persistedKey = await KeyModel.findById(keyId).lean();
        expect(persistedKey?.key_hash).toBeDefined();
        expect(persistedKey?.key_value).toContain("...");
        expect(persistedKey?.key_value).not.toBe(keyValue);

        await request(app)
            .get("/api/keys")
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                const listedKey = res.body.data.find(
                    (key: any) => key._id === keyId
                );
                expect(listedKey).toBeDefined();
                expect(listedKey.key_value).toContain("...");
                expect(listedKey.key_value).not.toBe(keyValue);
                expect(listedKey.key_hash).toBeUndefined();
            });

        await request(app)
            .put(`/api/keys/${keyId}/extend`)
            .set("Authorization", `Bearer ${token}`)
            .send({ additional_days: 7 })
            .expect(200);

        const extendedKey = await KeyModel.findById(keyId).lean();
        expect(extendedKey?.exp).toBeGreaterThan(createResponse.body.data[0].exp);

        await request(app)
            .delete(`/api/keys/${keyId}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(await KeyModel.findById(keyId).lean()).toBeNull();
    });
});
