import bcrypt from "bcryptjs";
import express, { Express } from "express";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import PizZip from "pizzip";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { SystemConfigModel } from "../../../modules/system-management/models/system-config.model";
import { UserModel } from "../../../modules/system-management/models/user.model";

const env = validateEnv()!;
const runId = `syscfg_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const managedConfigKeys = [
    "fontSize",
    "categoryPrefix",
    "keyExpiration",
    "hisEndpoint",
    "reportTemplate",
    "reportTemplates",
    "systemConfig",
];

let backupConfigs: any[] = [];
let uploadedTemplateFiles: string[] = [];

const envFilePath = path.resolve(process.cwd(), ".env");
const tempUploadDir = path.resolve(process.cwd(), "tmp-test-uploads", runId);
const templateUploadDir = path.resolve(process.cwd(), "uploads", "templates");

const readEnvFile = async () => {
    try {
        return await fs.promises.readFile(envFilePath, "utf8");
    } catch (error: any) {
        if (error.code === "ENOENT") return null;
        throw error;
    }
};

const backupSystemConfigs = async () => {
    backupConfigs = await SystemConfigModel.find({ key: { $in: managedConfigKeys } })
        .lean()
        .then((configs) => configs.map((config) => ({ ...config })));
};

const restoreSystemConfigs = async () => {
    await SystemConfigModel.deleteMany({ key: { $in: managedConfigKeys } });
    if (backupConfigs.length > 0) {
        await SystemConfigModel.collection.insertMany(backupConfigs);
    }
};

const cleanupFixtures = async () => {
    await Promise.all([
        UserModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        RoleModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        AccessHistoryModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        SystemConfigModel.deleteMany({ key: new RegExp(`^${runId}`) }),
    ]);
};

const cleanupUploadedFiles = async () => {
    await Promise.all(
        uploadedTemplateFiles.map((filename) =>
            fs.promises.rm(path.resolve(templateUploadDir, filename), { force: true })
        )
    );
    uploadedTemplateFiles = [];
    await fs.promises.rm(tempUploadDir, { recursive: true, force: true });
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

const createTempTemplateFile = async (filename: string) => {
    await fs.promises.mkdir(tempUploadDir, { recursive: true });
    const filePath = path.resolve(tempUploadDir, filename);
    const zip = new PizZip();
    zip.file("[Content_Types].xml", "<Types></Types>");
    zip.file("word/document.xml", "<document></document>");
    await fs.promises.writeFile(filePath, zip.generate({ type: "nodebuffer" }));
    return filePath;
};

beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(env.MONGO_DB_URI);
    }
});

beforeEach(async () => {
    await cleanupFixtures();
    await backupSystemConfigs();
    await SystemConfigModel.deleteMany({ key: { $in: managedConfigKeys } });
});

afterEach(async () => {
    await cleanupFixtures();
    await cleanupUploadedFiles();
    await restoreSystemConfigs();
});

afterAll(async () => {
    await cleanupFixtures();
    await cleanupUploadedFiles();
    await restoreSystemConfigs();
    await mongoose.disconnect();
});

describe("System Config E2E", () => {
    it("gets and updates system config without writing .env", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("config_admin");
        const token = await login(app, admin.username);
        const envBefore = await readEnvFile();

        const initialResponse = await request(app)
            .get("/api/config/system")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(initialResponse.body).toMatchObject({
            fontSize: expect.any(Number),
            categoryPrefix: expect.any(String),
            keyExpiration: expect.any(Number),
        });
        expect(initialResponse.body).toHaveProperty("reportTemplate");

        const updatePayload = {
            fontSize: 18,
            categoryPrefix: "SYSCFG",
            keyExpiration: 45,
            hisEndpoint: "http://localhost:9999/his",
        };

        const updateResponse = await request(app)
            .post("/api/config/system")
            .set("Authorization", `Bearer ${token}`)
            .send(updatePayload)
            .expect(200);

        expect(updateResponse.body).toMatchObject(updatePayload);

        const savedConfigResponse = await request(app)
            .get("/api/config/system")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(savedConfigResponse.body).toMatchObject(updatePayload);

        const savedConfigs = await SystemConfigModel.find({
            key: { $in: Object.keys(updatePayload) },
        }).lean();
        expect(savedConfigs).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ key: "fontSize", value: "18" }),
                expect.objectContaining({ key: "categoryPrefix", value: "SYSCFG" }),
                expect.objectContaining({ key: "keyExpiration", value: "45" }),
                expect.objectContaining({ key: "hisEndpoint", value: "http://localhost:9999/his" }),
            ])
        );

        await SystemConfigModel.create({
            key: `${runId}_custom_visible`,
            value: "visible-custom-value",
            created_by: admin._id,
        });

        await request(app)
            .get("/api/config/")
            .set("Authorization", `Bearer ${token}`)
            .expect(200)
            .expect((res) => {
                expect(res.body).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            key: `${runId}_custom_visible`,
                            value: "visible-custom-value",
                        }),
                    ])
                );
                expect(JSON.stringify(res.body)).not.toContain("hisEndpoint");
                expect(JSON.stringify(res.body)).not.toContain("reportTemplate");
                expect(JSON.stringify(res.body)).not.toContain("systemConfig");
            });

        expect(await readEnvFile()).toBe(envBefore);
    });

    it("uploads, sets default, and deletes report templates without writing .env", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("template_admin");
        const token = await login(app, admin.username);
        const envBefore = await readEnvFile();
        const firstTemplatePath = await createTempTemplateFile("first-template.docx");
        const secondTemplatePath = await createTempTemplateFile("second-template.docx");

        const firstUpload = await request(app)
            .post("/api/config/report-template")
            .set("Authorization", `Bearer ${token}`)
            .field("templateName", `${runId}_first`)
            .field("displayName", "First System Config Template")
            .field("isDefault", "true")
            .attach("file", firstTemplatePath)
            .expect(200);

        uploadedTemplateFiles.push(firstUpload.body.filename);
        expect(firstUpload.body).toMatchObject({
            id: expect.stringContaining(`${runId}_first`),
            filename: expect.stringMatching(/^template_.*\.docx$/),
            displayName: "First System Config Template",
            isDefault: true,
            originalFilename: "first-template.docx",
        });
        await expect(
            fs.promises.access(path.resolve(templateUploadDir, firstUpload.body.filename))
        ).resolves.toBeUndefined();

        const secondUpload = await request(app)
            .post("/api/config/report-template")
            .set("Authorization", `Bearer ${token}`)
            .field("templateName", `${runId}_second`)
            .field("displayName", "Second System Config Template")
            .field("isDefault", "false")
            .attach("file", secondTemplatePath)
            .expect(200);

        uploadedTemplateFiles.push(secondUpload.body.filename);
        expect(secondUpload.body).toMatchObject({
            id: expect.stringContaining(`${runId}_second`),
            filename: expect.stringMatching(/^template_.*\.docx$/),
            displayName: "Second System Config Template",
            isDefault: false,
            originalFilename: "second-template.docx",
        });
        await expect(
            fs.promises.access(path.resolve(templateUploadDir, secondUpload.body.filename))
        ).resolves.toBeUndefined();

        const templatesResponse = await request(app)
            .get("/api/config/report-templates")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(templatesResponse.body).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: firstUpload.body.id,
                    filename: firstUpload.body.filename,
                    isDefault: true,
                }),
                expect.objectContaining({
                    id: secondUpload.body.id,
                    filename: secondUpload.body.filename,
                    isDefault: false,
                }),
            ])
        );

        const setDefaultResponse = await request(app)
            .post(`/api/config/report-templates/${secondUpload.body.id}/default`)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(setDefaultResponse.body).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ id: firstUpload.body.id, isDefault: false }),
                expect.objectContaining({ id: secondUpload.body.id, isDefault: true }),
            ])
        );

        const systemConfigResponse = await request(app)
            .get("/api/config/system")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(systemConfigResponse.body.reportTemplate).toBe(secondUpload.body.filename);

        await request(app)
            .delete(`/api/config/report-templates/${firstUpload.body.id}`)
            .set("Authorization", `Bearer ${token}`)
            .expect(204);

        await expect(
            fs.promises.access(path.resolve(templateUploadDir, firstUpload.body.filename))
        ).rejects.toMatchObject({ code: "ENOENT" });

        const finalTemplatesResponse = await request(app)
            .get("/api/config/report-templates")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(finalTemplatesResponse.body).toEqual(
            expect.not.arrayContaining([
                expect.objectContaining({ id: firstUpload.body.id }),
            ])
        );
        expect(finalTemplatesResponse.body).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: secondUpload.body.id,
                    filename: secondUpload.body.filename,
                    isDefault: true,
                }),
            ])
        );

        expect(await readEnvFile()).toBe(envBefore);
    });

    it("rejects invalid config and template operations without writing .env", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("config_failure_admin");
        const token = await login(app, admin.username);
        const envBefore = await readEnvFile();

        await request(app)
            .post("/api/config/system")
            .set("Authorization", `Bearer ${token}`)
            .send({
                fontSize: 7,
                hisEndpoint: "not-a-url",
            })
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toContain("Cỡ chữ tối thiểu là 8");
            });

        await request(app)
            .post("/api/config/report-template")
            .set("Authorization", `Bearer ${token}`)
            .field("templateName", `${runId}_missing_file`)
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toBe("No file uploaded");
            });

        await request(app)
            .post("/api/config/reportTemplates")
            .set("Authorization", `Bearer ${token}`)
            .send({ value: "[]" })
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toContain("Reserved config key");
            });

        await request(app)
            .get("/api/config/reportTemplate")
            .set("Authorization", `Bearer ${token}`)
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toContain("Reserved config key");
            });

        await request(app)
            .delete("/api/config/reportTemplate")
            .set("Authorization", `Bearer ${token}`)
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toContain("Reserved config key");
            });

        const invalidTemplatePath = path.resolve(tempUploadDir, "invalid-template.docx");
        await fs.promises.mkdir(tempUploadDir, { recursive: true });
        await fs.promises.writeFile(invalidTemplatePath, Buffer.from([0x50, 0x4b, 0x03, 0x04]));

        await request(app)
            .post("/api/config/report-template")
            .set("Authorization", `Bearer ${token}`)
            .field("templateName", `${runId}_invalid_file`)
            .attach("file", invalidTemplatePath)
            .expect(400)
            .expect((res) => {
                expect(res.body.message).toBe("Invalid file content for template upload");
                expect(JSON.stringify(res.body)).not.toContain(tempUploadDir);
                expect(JSON.stringify(res.body)).not.toContain("uploads");
            });

        await request(app)
            .post(`/api/config/report-templates/${runId}_missing/default`)
            .set("Authorization", `Bearer ${token}`)
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toContain("not found");
            });

        await request(app)
            .delete(`/api/config/report-templates/${runId}_missing`)
            .set("Authorization", `Bearer ${token}`)
            .expect(404)
            .expect((res) => {
                expect(res.body.message).toContain("not found");
            });

        expect(await readEnvFile()).toBe(envBefore);
    });

    it("falls back to empty template list when reportTemplates config is invalid JSON", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("config_invalid_json_admin");
        const token = await login(app, admin.username);

        await SystemConfigModel.create({
            key: "reportTemplates",
            value: "{invalid json",
            created_by: admin._id,
        });

        const response = await request(app)
            .get("/api/config/report-templates")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

        expect(response.body).toEqual([]);
    });
});
