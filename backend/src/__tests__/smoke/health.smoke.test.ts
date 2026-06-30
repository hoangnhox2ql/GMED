import { createApp } from "../helpers/app";
import { cleanupByRunId } from "../helpers/cleanup";
import { connectTestDb, disconnectTestDb } from "../helpers/db";
import request from "supertest";

const runId = `smoke_${Date.now()}_${Math.random().toString(36).slice(2)}`;

beforeAll(connectTestDb);
afterAll(async () => {
    await cleanupByRunId(runId);
    await disconnectTestDb();
});

describe("Backend smoke checks", () => {
    it("serves root, health, and public config endpoints", async () => {
        const app = createApp();

        await request(app)
            .get("/api/")
            .set("X-Request-Id", `${runId}-root`)
            .expect(200)
            .expect((res) => {
                expect(res.headers["x-request-id"]).toBe(`${runId}-root`);
                expect(res.headers["content-security-policy"]).toContain("connect-src 'self'");
                expect(res.body.message).toContain("Hello World");
            });

        await request(app)
            .get("/api/health")
            .expect(200)
            .expect((res) => {
                expect(res.body.status).toBe("ok");
            });

        await request(app)
            .get("/api/health/ready")
            .expect(200)
            .expect((res) => {
                expect(res.body.status).toBe("ready");
                expect(res.body.db).toBe("connected");
            });

        await request(app)
            .get("/api/config/public")
            .expect(200)
            .expect((res) => {
                expect(res.body).toHaveProperty("fontSize");
            });
    });
});
