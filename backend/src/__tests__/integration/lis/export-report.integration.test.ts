jest.mock(
    "../../../modules/test-request-management/utils/docx-to-pdf.util",
    () => ({
        convertDocxToPdf: jest.fn(async (_docxPath: string, pdfPath: string) => {
            const fs = require("fs");
            fs.writeFileSync(
                pdfPath,
                Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF")
            );
        }),
    })
);

import bcrypt from "bcryptjs";
import express, { Express } from "express";
import fs from "fs";
import mongoose, { Types } from "mongoose";
import path from "path";
import PizZip from "pizzip";
import request from "supertest";

import { bootstrapExpress } from "../../../app";
import { validateEnv } from "../../../config/env.config";
import { Gender } from "../../../enums/gender.enum";
import { TestCatalogueModel } from "../../../modules/category-management/models/test-catalogue.model";
import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { SampleModel } from "../../../modules/sample-management/models/sample.model";
import { SampleTypeModel } from "../../../modules/sample-management/models/sample-type.model";
import { AccessHistoryModel } from "../../../modules/system-management/models/access-history.model";
import { RoleModel } from "../../../modules/system-management/models/role.model";
import { SystemConfigModel } from "../../../modules/system-management/models/system-config.model";
import { UserModel } from "../../../modules/system-management/models/user.model";
import { TestIndexModel } from "../../../modules/test-index/models/test-index.model";
import { PatientModel } from "../../../modules/test-request-management/models/patient.model";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";

const env = validateEnv()!;
const runId = `export_e2e_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const password = "Password123!";
const managedConfigKeys = ["reportTemplate", "reportTemplates"];
const createdUserIds = new Set<string>();
const uploadedTemplateFiles = new Set<string>();

let backupConfigs: any[] = [];

const templateUploadDir = path.resolve(process.cwd(), "uploads", "templates");

const binaryParser: any = (
    res: NodeJS.ReadableStream,
    callback: (err: Error | null, body: Buffer) => void
) => {
    const chunks: Buffer[] = [];
    res.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    res.on("end", () => callback(null, Buffer.concat(chunks)));
    res.on("error", callback);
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

const cleanupUploadedTemplates = async () => {
    await Promise.all(
        Array.from(uploadedTemplateFiles).map((filename) =>
            fs.promises.rm(path.resolve(templateUploadDir, filename), { force: true })
        )
    );
    uploadedTemplateFiles.clear();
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
        sample_type_code: `${runId}_SERUM`,
        type_name: `${runId} serum`,
        storage_conditions: "2-8C",
        created_by: createdBy,
    });

    const testIndex = await TestIndexModel.create({
        test_index_code: `${runId}_GLU`,
        index_name: `${runId} glucose`,
        created_by: createdBy,
    });

    const testCatalogue = await TestCatalogueModel.create({
        test_catalogue_name: `${runId} export chemistry`,
        created_by: createdBy,
    });

    const testList = await TestListModel.create({
        test_list_name: `${runId} glucose report`,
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
                ranges: {
                    normal_values: "3.9-5.5",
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

    return { testList };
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
                    doctor_name: "Dr Export",
                    department: "Report",
                    diagnostic: "Export report",
                },
                patient_infor: {
                    patient_name: patientName,
                    dob: "1991-04-20",
                    gender: Gender.OTHER,
                    phone: "0900000099",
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

const createDocxTemplate = async (filename: string, marker: string) => {
    await fs.promises.mkdir(templateUploadDir, { recursive: true });

    const zip = new PizZip();
    zip.file(
        "[Content_Types].xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
    );
    zip.file(
        "_rels/.rels",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
    );
    zip.file(
        "word/document.xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:r>
        <w:t>${marker} {test_request_code} {patient_name}</w:t>
      </w:r>
    </w:p>
  </w:body>
</w:document>`
    );

    const buffer = zip.generate({ type: "nodebuffer", compression: "DEFLATE" });
    const filePath = path.resolve(templateUploadDir, filename);
    await fs.promises.writeFile(filePath, buffer);
    uploadedTemplateFiles.add(filename);
    return filePath;
};

const documentXmlFromDocx = (buffer: Buffer) => {
    const zip = new PizZip(buffer);
    return zip.file("word/document.xml")?.asText() || "";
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
    await cleanupUploadedTemplates();
    await restoreSystemConfigs();
});

afterAll(async () => {
    await cleanupFixtures();
    await cleanupUploadedTemplates();
    await restoreSystemConfigs();
    await mongoose.disconnect();
});

describe("Export report E2E", () => {
    it("exports DOCX with configured report template from system config", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("docx_admin");
        const token = await login(app, admin.username);
        const { testList } = await createTestListFixture(admin._id);
        const patientName = `${runId} configured template patient`;
        const testRequest = await createTestRequest(
            app,
            token,
            testList._id.toString(),
            patientName
        );
        const templateFilename = `${runId}_configured_report.docx`;
        await createDocxTemplate(templateFilename, "CONFIGURED_TEMPLATE_MARKER");
        await SystemConfigModel.create({
            key: "reportTemplate",
            value: templateFilename,
            created_by: admin._id,
        });

        const response = await request(app)
            .get(`/api/test-requests/${testRequest._id}/export`)
            .set("Authorization", `Bearer ${token}`)
            .query({ format: "docx" })
            .buffer(true)
            .parse(binaryParser)
            .expect(200);

        expect(response.headers["content-type"]).toContain(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        );
        expect(response.headers["content-disposition"]).toContain(".docx");
        expect(response.body.subarray(0, 2).toString()).toBe("PK");

        const documentXml = documentXmlFromDocx(response.body);
        expect(documentXml).toContain("CONFIGURED_TEMPLATE_MARKER");
        expect(documentXml).toContain(testRequest.test_request_code);
        expect(documentXml).toContain(patientName);
    });

    it("falls back to bundled DOCX template when configured template file is missing", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("fallback_admin");
        const token = await login(app, admin.username);
        const { testList } = await createTestListFixture(admin._id);
        const patientName = `${runId} fallback patient`;
        const testRequest = await createTestRequest(
            app,
            token,
            testList._id.toString(),
            patientName
        );
        await SystemConfigModel.create({
            key: "reportTemplate",
            value: `${runId}_missing_template.docx`,
            created_by: admin._id,
        });

        const response = await request(app)
            .get(`/api/test-requests/${testRequest._id}/export`)
            .set("Authorization", `Bearer ${token}`)
            .query({ format: "docx" })
            .buffer(true)
            .parse(binaryParser)
            .expect(200);

        expect(response.headers["content-type"]).toContain(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        );
        expect(response.body.subarray(0, 2).toString()).toBe("PK");

        const documentXml = documentXmlFromDocx(response.body);
        expect(documentXml).not.toContain("CONFIGURED_TEMPLATE_MARKER");
        expect(documentXml).toContain(testRequest.test_request_code);
        expect(documentXml).toContain(patientName);
    });

    it("exports PDF when requested", async () => {
        const app = createApp();
        const { user: admin } = await createSuperAdmin("pdf_admin");
        const token = await login(app, admin.username);
        const { testList } = await createTestListFixture(admin._id);
        const patientName = `${runId} pdf patient`;
        const testRequest = await createTestRequest(
            app,
            token,
            testList._id.toString(),
            patientName
        );
        const templateFilename = `${runId}_pdf_report.docx`;
        await createDocxTemplate(templateFilename, "PDF_TEMPLATE_MARKER");
        await SystemConfigModel.create({
            key: "reportTemplate",
            value: templateFilename,
            created_by: admin._id,
        });

        const response = await request(app)
            .get(`/api/test-requests/${testRequest._id}/export`)
            .set("Authorization", `Bearer ${token}`)
            .query({ format: "pdf" })
            .buffer(true)
            .parse(binaryParser)
            .expect(200);

        expect(response.headers["content-type"]).toContain("application/pdf");
        expect(response.headers["content-disposition"]).toContain(".pdf");
        expect(response.body.subarray(0, 5).toString()).toBe("%PDF-");
    });
});
