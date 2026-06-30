import fs from "fs";
import PizZip from "pizzip";

jest.mock("../../../config/logger", () => ({
    logger: {
        debug: jest.fn(),
        error: jest.fn(),
        info: jest.fn(),
        warn: jest.fn(),
    },
}));

jest.mock("../../../modules/system-management/models/system-config.model", () => ({
    SystemConfigModel: {
        bulkWrite: jest.fn(),
        deleteOne: jest.fn(),
        find: jest.fn(),
        findByIdAndUpdate: jest.fn(),
        findOne: jest.fn(),
        findOneAndUpdate: jest.fn(),
    },
}));

import { logger } from "../../../config/logger";
import BadRequestError from "../../../errors/bad-request.error";
import { hasZipDocumentEntries } from "../../../modules/system-management/controllers/system-config.controller";
import { SystemConfigService } from "../../../modules/system-management/services/system-config.service";
import { SystemConfigModel } from "../../../modules/system-management/models/system-config.model";

describe("SystemConfigService", () => {
    const model = SystemConfigModel as any;

    beforeEach(() => {
        jest.clearAllMocks();
        model.bulkWrite.mockResolvedValue({});
        model.findOneAndUpdate.mockResolvedValue({});
    });

    it("escapes case-insensitive config lookup and does not log raw values", async () => {
        model.findOne
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({ _id: "config-id" });
        model.findByIdAndUpdate.mockResolvedValueOnce({
            key: "his.endpoint",
            value: "http://secret.local",
        });

        const service = new SystemConfigService();
        await service.setConfig("his.endpoint", "http://secret.local");

        expect(model.findOne.mock.calls[1][0].key.$regex.source).toBe("^his\\.endpoint$");
        expect(model.findByIdAndUpdate).toHaveBeenCalledWith(
            "config-id",
            { value: "http://secret.local" },
            { new: true, runValidators: true }
        );
        expect(logger.info).toHaveBeenCalledWith("Setting system config", {
            key: "his.endpoint",
        });
        expect(JSON.stringify((logger.info as jest.Mock).mock.calls)).not.toContain(
            "http://secret.local"
        );
    });

    it("updates DTO config entries through canonical state and mirrors legacy keys", async () => {
        model.find.mockResolvedValueOnce([
            { key: "fontSize", value: "18" },
            { key: "hisEndpoint", value: "http://localhost:9999/his" },
        ]);

        const service = new SystemConfigService();
        const result = await service.updateSystemConfigDTO({
            fontSize: 18,
            hisEndpoint: "http://localhost:9999/his",
        });

        expect(model.findOneAndUpdate).toHaveBeenCalledWith(
            { key: "systemConfig" },
            expect.objectContaining({
                $set: expect.objectContaining({
                    value: expect.stringContaining("\"fontSize\":18"),
                }),
                $setOnInsert: expect.objectContaining({
                    key: "systemConfig",
                }),
            }),
            expect.objectContaining({
                new: true,
                upsert: true,
            })
        );
        expect(model.bulkWrite).toHaveBeenCalledTimes(1);
        expect(model.bulkWrite.mock.calls[0][0]).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    updateOne: expect.objectContaining({
                        filter: { key: "fontSize" },
                    }),
                }),
                expect.objectContaining({
                    updateOne: expect.objectContaining({
                        filter: { key: "hisEndpoint" },
                    }),
                }),
            ])
        );
        expect(model.bulkWrite.mock.calls[0][1]).toEqual({ ordered: true });
        expect(result).toMatchObject({
            fontSize: 18,
            hisEndpoint: "http://localhost:9999/his",
        });
    });

    it("reads canonical config state before legacy values", async () => {
        model.find.mockResolvedValueOnce([
            { key: "fontSize", value: "12" },
            {
                key: "systemConfig",
                value: JSON.stringify({
                    fontSize: 20,
                    categoryPrefix: "CAN",
                    keyExpiration: 15,
                    reportTemplate: "canonical.docx",
                }),
            },
        ]);

        const service = new SystemConfigService();
        const result = await service.getSystemConfigDTO();

        expect(result).toMatchObject({
            fontSize: 20,
            categoryPrefix: "CAN",
            keyExpiration: 15,
            reportTemplate: "canonical.docx",
        });
    });

    it("lists only custom config keys through the raw config list", async () => {
        model.find.mockResolvedValueOnce([
            { key: "custom.visible", value: "ok" },
        ]);

        const service = new SystemConfigService();
        const result = await service.getAllConfigs();

        expect(model.find).toHaveBeenCalledWith({
            key: {
                $nin: expect.arrayContaining([
                    "hisEndpoint",
                    "reportTemplate",
                    "reportTemplates",
                    "systemConfig",
                ]),
            },
        });
        expect(result).toEqual([{ key: "custom.visible", value: "ok" }]);
    });

    it("blocks reserved and invalid custom config keys", () => {
        const service = new SystemConfigService();

        expect(() => service.assertCustomConfigKey("custom.safe-key_1")).not.toThrow();
        expect(() => service.assertCustomConfigKey("reportTemplates")).toThrow(BadRequestError);
        expect(() => service.assertCustomConfigKey("bad key")).toThrow(BadRequestError);
    });

    it("sanitizes report template metadata and persists default state atomically", async () => {
        jest.spyOn(fs, "existsSync").mockReturnValueOnce(true);
        model.find.mockResolvedValueOnce([{ key: "reportTemplates", value: "[]" }]);

        const service = new SystemConfigService();
        const result = await service.saveReportTemplate(
            "template_safe.docx",
            "../unsafe/name",
            "<Display>|Name",
            true
        );

        expect(result.filename).toBe("template_safe.docx");
        expect(result.displayName).toBe("DisplayName");
        expect(result.id).not.toContain("/");
        expect(result.id).toContain("..unsafename_");
        expect(model.findOneAndUpdate).toHaveBeenCalledTimes(1);
        expect(model.findOneAndUpdate.mock.calls[0][0]).toEqual({
            key: "systemConfig",
        });
        expect(model.findOneAndUpdate.mock.calls[0][1].$set.value).toContain("template_safe.docx");
        expect(model.bulkWrite).toHaveBeenCalledWith(
            expect.arrayContaining([
                expect.objectContaining({
                    updateOne: expect.objectContaining({
                        filter: { key: "reportTemplates" },
                    }),
                }),
                expect.objectContaining({
                    updateOne: expect.objectContaining({
                        filter: { key: "reportTemplate" },
                    }),
                }),
            ]),
            { ordered: true }
        );

        (fs.existsSync as jest.Mock).mockRestore();
    });

    it("retries report template metadata save when CAS detects a stale value", async () => {
        jest.spyOn(fs, "existsSync").mockReturnValue(true);
        model.find
            .mockResolvedValueOnce([
                {
                    key: "systemConfig",
                    value: JSON.stringify({ reportTemplates: [] }),
                },
            ])
            .mockResolvedValueOnce([
                {
                    key: "systemConfig",
                    value: JSON.stringify({ reportTemplates: [{ id: "other" }] }),
                },
            ]);
        model.findOneAndUpdate
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({ key: "systemConfig" });

        const service = new SystemConfigService();
        const result = await service.saveReportTemplate(
            "template_safe.docx",
            "safe",
            "Safe",
            false
        );

        expect(result.displayName).toBe("Safe");
        expect(model.findOneAndUpdate).toHaveBeenCalledTimes(2);
        expect(model.findOneAndUpdate.mock.calls[0][0]).toEqual({
            key: "systemConfig",
            value: JSON.stringify({ reportTemplates: [] }),
        });
        expect(model.findOneAndUpdate.mock.calls[1][0]).toEqual({
            key: "systemConfig",
            value: JSON.stringify({ reportTemplates: [{ id: "other" }] }),
        });

        (fs.existsSync as jest.Mock).mockRestore();
    });

    it("rejects oversized zip template structures", () => {
        const tooManyEntriesZip = new PizZip();
        tooManyEntriesZip.file("[Content_Types].xml", "<Types></Types>");
        tooManyEntriesZip.file("word/document.xml", "<document></document>");
        for (let index = 0; index < 501; index++) {
            tooManyEntriesZip.file(`word/extra-${index}.xml`, "<xml />");
        }

        expect(
            hasZipDocumentEntries(
                tooManyEntriesZip.generate({ type: "nodebuffer" }),
                ".docx"
            )
        ).toBe(false);

        const zipBombLikeTemplate = new PizZip();
        zipBombLikeTemplate.file("[Content_Types].xml", "<Types></Types>");
        zipBombLikeTemplate.file("word/document.xml", "A".repeat(21 * 1024 * 1024));

        expect(
            hasZipDocumentEntries(
                zipBombLikeTemplate.generate({
                    type: "nodebuffer",
                    compression: "DEFLATE",
                }),
                ".docx"
            )
        ).toBe(false);
    });
});
