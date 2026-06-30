import { Request, Response } from "express";
import fs from "fs";
import { Types } from "mongoose";
import path from "path";
import PizZip from "pizzip";

import { logger } from "../../../config/logger";
import BadRequestError from "../../../errors/bad-request.error";
import InternalServerError from "../../../errors/internal-server.error";
import { ISystemConfigDTO } from "../interfaces/system-config.interface";
import { SystemConfigService } from "../services/system-config.service";
import {
    SetConfigSchema,
    UpdateSystemConfigSchema,
} from "../validations/system-config.validation";

const MAX_ZIP_TEMPLATE_ENTRIES = 500;
const MAX_ZIP_TEMPLATE_COMPRESSED_BYTES = 5 * 1024 * 1024;
const MAX_ZIP_TEMPLATE_UNCOMPRESSED_BYTES = 20 * 1024 * 1024;
const MAX_ZIP_TEMPLATE_COMPRESSION_RATIO = 100;

export const hasZipDocumentEntries = (buffer: Buffer, extension: string) => {
    try {
        const zip = new PizZip(buffer);
        const entries = Object.keys(zip.files);
        let totalCompressedSize = 0;
        let totalUncompressedSize = 0;

        for (const entry of entries) {
            const zipEntry = zip.files[entry] as any;
            if (zipEntry?.dir) {
                continue;
            }

            const compressedSize = Number(zipEntry?._data?.compressedSize);
            const uncompressedSize = Number(zipEntry?._data?.uncompressedSize);
            if (
                !Number.isSafeInteger(compressedSize) ||
                !Number.isSafeInteger(uncompressedSize) ||
                compressedSize < 0 ||
                uncompressedSize < 0
            ) {
                return false;
            }

            totalCompressedSize += compressedSize;
            totalUncompressedSize += uncompressedSize;

            if (
                compressedSize > 0 &&
                uncompressedSize / compressedSize > MAX_ZIP_TEMPLATE_COMPRESSION_RATIO
            ) {
                return false;
            }
        }

        if (
            entries.length > MAX_ZIP_TEMPLATE_ENTRIES ||
            totalCompressedSize > MAX_ZIP_TEMPLATE_COMPRESSED_BYTES ||
            totalUncompressedSize > MAX_ZIP_TEMPLATE_UNCOMPRESSED_BYTES
        ) {
            return false;
        }

        const hasContentTypes = entries.includes("[Content_Types].xml");
        const hasDocumentRoot =
            extension === ".docx"
                ? entries.some((entry) => entry.startsWith("word/"))
                : entries.some((entry) => entry.startsWith("xl/"));

        return hasContentTypes && hasDocumentRoot;
    } catch (error) {
        logger.warn("Invalid ZIP template upload", { extension, error });
        return false;
    }
};

const isValidTemplateSignature = async (filePath: string, extension: string) => {
    const fileBuffer = await fs.promises.readFile(filePath);
    const header = fileBuffer.subarray(0, 8);

    if (extension === ".pdf") {
        return header.subarray(0, 4).equals(Buffer.from("%PDF"));
    }

    if (extension === ".doc") {
        return header.equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
    }

    if (extension === ".docx" || extension === ".xlsx") {
        return header[0] === 0x50 && header[1] === 0x4b && hasZipDocumentEntries(fileBuffer, extension);
    }

    return false;
};

export class SystemConfigController {
    private systemConfigService: SystemConfigService;

    constructor() {
        this.systemConfigService = new SystemConfigService();
    }

    getAllConfigs = async (_req: Request, res: Response): Promise<void> => {
        const configs = await this.systemConfigService.getAllConfigs();
        res.status(200).json(configs);
    };

    getConfigByKey = async (req: Request, res: Response): Promise<void> => {
        const { key } = req.params;
        this.systemConfigService.assertCustomConfigKey(key);

        const config = await this.systemConfigService.getConfigByKey(key);
        res.status(200).json(config);
    };

    setConfig = async (req: Request, res: Response): Promise<void> => {
        const { key } = req.params;
        this.systemConfigService.assertCustomConfigKey(key);

        const { value } = SetConfigSchema.parse(req.body);
        const userId = req.userData?.userId ? new Types.ObjectId(req.userData.userId) : undefined;
        const config = await this.systemConfigService.setConfig(key, value, userId);
        res.status(200).json(config);
    };

    deleteConfig = async (req: Request, res: Response): Promise<void> => {
        const { key } = req.params;
        this.systemConfigService.assertCustomConfigKey(key);

        await this.systemConfigService.deleteConfig(key);
        res.status(204).send();
    };

    getSystemConfig = async (_req: Request, res: Response): Promise<void> => {
        const config = await this.systemConfigService.getSystemConfigDTO();
        res.status(200).json(config);
    };

    getPublicSystemConfig = async (_req: Request, res: Response): Promise<void> => {
        const config = await this.systemConfigService.getSystemConfigFromEnvOnly();
        res.status(200).json(config);
    };

    updateSystemConfig = async (req: Request, res: Response): Promise<void> => {
        const configDTO: ISystemConfigDTO = UpdateSystemConfigSchema.parse(req.body);
        const userId = req.userData?.userId ? new Types.ObjectId(req.userData.userId) : undefined;
        const updatedConfig = await this.systemConfigService.updateSystemConfigDTO(configDTO, userId);
        res.status(200).json(updatedConfig);
    };

    uploadReportTemplate = async (req: Request, res: Response): Promise<void> => {
        const file = req.file;
        if (!file) {
            throw new BadRequestError("No file uploaded");
        }

        const filePath = path.resolve(file.path);

        try {
            const originalFilename = file.originalname;
            const templateName = (req.body.templateName || req.query.templateName || "default") as string;
            const displayName = (req.body.displayName || req.query.displayName || originalFilename) as string;
            const isDefault = req.body.isDefault === "true" || req.query.isDefault === "true" || false;

            if (!fs.existsSync(filePath)) {
                logger.error("Uploaded template file is missing on disk", { filePath });
                throw new InternalServerError("File upload failed");
            }

            const extension = path.extname(file.originalname).toLowerCase();
            if (extension !== ".docx") {
                await fs.promises.rm(filePath, { force: true });
                throw new BadRequestError("Only DOCX report templates are supported");
            }
            if (!(await isValidTemplateSignature(filePath, extension))) {
                await fs.promises.rm(filePath, { force: true });
                throw new BadRequestError("Invalid file content for template upload");
            }

            const userId = req.userData?.userId ? new Types.ObjectId(req.userData.userId) : undefined;
            const result = await this.systemConfigService.saveReportTemplate(
                file.filename,
                templateName,
                displayName,
                isDefault,
                userId
            );

            res.status(200).json({
                ...result,
                originalFilename,
            });
        } catch (error) {
            if (!(error instanceof BadRequestError)) {
                logger.error("Error uploading report template", { error });
                await fs.promises.rm(filePath, { force: true });
                throw new InternalServerError("Error uploading report template");
            }
            throw error;
        }
    };

    getTemplates = async (_req: Request, res: Response): Promise<void> => {
        const templates = await this.systemConfigService.getReportTemplates();
        res.status(200).json(templates);
    };

    setDefaultTemplate = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;
        if (!id) {
            throw new BadRequestError("Template ID is required");
        }

        const userId = req.userData?.userId ? new Types.ObjectId(req.userData.userId) : undefined;
        const result = await this.systemConfigService.setDefaultReportTemplate(id, userId);
        res.status(200).json(result);
    };

    deleteTemplate = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;
        if (!id) {
            throw new BadRequestError("Template ID is required");
        }

        const userId = req.userData?.userId ? new Types.ObjectId(req.userData.userId) : undefined;
        await this.systemConfigService.deleteReportTemplate(id, userId);
        res.status(204).send();
    };
}
