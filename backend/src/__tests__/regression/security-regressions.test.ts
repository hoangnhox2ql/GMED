import fs from "fs";
import path from "path";
import request from "supertest";

import { createApp } from "../helpers/app";
import { createSuperAdmin, login } from "../helpers/auth";
import { cleanupByRunId } from "../helpers/cleanup";
import { connectTestDb, disconnectTestDb } from "../helpers/db";

const runId = `security_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const downloadFixtures: string[] = [];

beforeAll(connectTestDb);
afterEach(async () => cleanupByRunId(runId, { filePaths: downloadFixtures }));
afterAll(async () => {
    await cleanupByRunId(runId, { filePaths: downloadFixtures });
    await disconnectTestDb();
});

describe("Security regression coverage", () => {
    it("downloads template files and sanitizes traversal-style filenames", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin(runId, "download_admin");
        const token = await login(app, admin.username);
        const uploadsDir = path.resolve(process.cwd(), "uploads", "templates");
        fs.mkdirSync(uploadsDir, { recursive: true });

        const fileName = `${runId}_download.docx`;
        const filePath = path.join(uploadsDir, fileName);
        fs.writeFileSync(filePath, "download-fixture");
        downloadFixtures.push(filePath);

        await request(app)
            .get(`/api/downloads/templates/${fileName}`)
            .expect(401);

        await request(app)
            .get(`/api/downloads/templates/${fileName}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.headers["content-disposition"]).toContain(fileName);
                expect(res.text).toBe("download-fixture");
            });

        await request(app)
            .post("/api/downloads/templates")
            .set("Authorization", `Bearer ${token}`)
            .send({ loai: "templates", file_name: fileName })
            .expect(200)
            .expect((res) => {
                expect(res.headers["content-disposition"]).toContain(fileName);
                expect(res.text).toBe("download-fixture");
            });

        await request(app)
            .post("/api/downloads/templates")
            .set("Authorization", `Bearer ${token}`)
            .send({})
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toBe("No filename provided in request body");
            });

        await request(app)
            .post("/api/downloads/templates")
            .set("Authorization", `Bearer ${token}`)
            .send({ loai: "templates", file_name: "../../.env" })
            .expect(400)
            .expect((res) => {
                expect(res.body.success).toBe(false);
                expect(res.body.message).toBe("Unsupported file type");
                expect(res.body.path).toBeUndefined();
                expect(res.body.directories).toBeUndefined();
            });

        await request(app)
            .post("/api/downloads/templates")
            .set("Authorization", `Bearer ${token}`)
            .send({ loai: "../secrets", file_name: fileName })
            .expect(400)
            .expect((res) => {
                expect(res.body.success).toBe(false);
                expect(res.body.message).toBe("Unsupported file type");
            });

        await request(app)
            .get(`/api/downloads/templates/${runId}_missing.docx`)
            .set("Authorization", `Bearer ${token}`)
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toBe(`File not found: ${runId}_missing.docx`);
                expect(res.body.path).toBeUndefined();
                expect(res.body.directories).toBeUndefined();
            });
    });
});
