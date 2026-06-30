import { randomUUID } from "crypto";
import dotenv from "dotenv";
import fs from "fs";
import mongoose, { ClientSession, Types } from "mongoose";
import path from "path";

import { getEnvConfig } from "../../../config/env.config";
import { logger } from "../../../config/logger";
import BadRequestError from "../../../errors/bad-request.error";
import NotFoundError from "../../../errors/not-found.error";
import { escapeRegExp } from "../../../utils/util";
import { IReportTemplate, ISystemConfig, ISystemConfigDTO } from "../interfaces/system-config.interface";
import { SystemConfigModel } from "../models/system-config.model";

dotenv.config();

const TEMPLATE_CONFIG_KEY = "reportTemplates";
const DEFAULT_TEMPLATE_CONFIG_KEY = "reportTemplate";
const SYSTEM_CONFIG_STATE_KEY = "systemConfig";
const RESERVED_CONFIG_KEYS = new Set([
    "fontSize",
    "categoryPrefix",
    "keyExpiration",
    "hisEndpoint",
    DEFAULT_TEMPLATE_CONFIG_KEY,
    TEMPLATE_CONFIG_KEY,
    SYSTEM_CONFIG_STATE_KEY,
]);
const CUSTOM_CONFIG_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
const MAX_TEMPLATE_SAVE_RETRIES = 3;
const REPORT_TEMPLATE_EXTENSION = ".docx";

type ConfigEntry = { key: string; value: string };
type SystemConfigState = Partial<ISystemConfigDTO>;
type LoadedSystemConfigState = {
    state: SystemConfigState;
    rawValue?: string;
    exists: boolean;
};
type ReportTemplateState = {
    templates: IReportTemplate[];
    rawValue?: string;
    exists: boolean;
    systemState: SystemConfigState;
};

const sanitizeTemplateLabel = (value: string, fallback: string) => {
    const sanitized = value
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
        .replace(/\s+/g, " ")
        .trim();

    return sanitized.slice(0, 120) || fallback;
};

const getTemplatesDirectory = () =>
    path.resolve(process.cwd(), "uploads", "templates");

const resolveManagedTemplatePath = (filename: string) => {
    if (filename !== path.basename(filename)) {
        throw new BadRequestError("Ten file mau bao cao khong hop le");
    }

    if (path.extname(filename).toLowerCase() !== REPORT_TEMPLATE_EXTENSION) {
        throw new BadRequestError("Mau bao cao chi ho tro file DOCX");
    }

    const templatesDir = getTemplatesDirectory();
    const resolvedPath = path.resolve(templatesDir, filename);
    const relativePath = path.relative(templatesDir, resolvedPath);
    if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
        throw new BadRequestError("Duong dan mau bao cao khong hop le");
    }

    return resolvedPath;
};

const isTransactionUnsupported = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    return /transaction|replica set|mongos|standalone|Transaction numbers/i.test(message);
};

export class SystemConfigService {
    private static reportTemplateLock: Promise<unknown> = Promise.resolve();

    private async withReportTemplateLock<T>(operation: () => Promise<T>): Promise<T> {
        const previous = SystemConfigService.reportTemplateLock;
        let release!: () => void;
        SystemConfigService.reportTemplateLock = new Promise<void>((resolve) => {
            release = resolve;
        });

        await previous.catch(() => undefined);
        try {
            return await operation();
        } finally {
            release();
        }
    }

    private buildConfigBulkOperations(
        entries: ConfigEntry[],
        userId?: Types.ObjectId
    ) {
        const now = new Date();
        return entries.map((entry) => ({
            updateOne: {
                filter: { key: entry.key },
                update: {
                    $set: {
                        value: entry.value,
                        ...(userId ? { updated_by: userId } : {}),
                        updated_at: now,
                    },
                    $setOnInsert: {
                        key: entry.key,
                        ...(userId ? { created_by: userId } : {}),
                        created_at: now,
                    },
                },
                upsert: true,
            },
        }));
    }

    private canAttemptTransaction() {
        return mongoose.connection.readyState === 1;
    }

    private async runInTransactionOrFallback(
        operation: (session?: ClientSession) => Promise<void>,
        fallback: () => Promise<void>
    ) {
        if (!this.canAttemptTransaction()) {
            await fallback();
            return;
        }

        const session = await mongoose.startSession();
        try {
            await session.withTransaction(async () => {
                await operation(session);
            });
        } catch (error) {
            if (!isTransactionUnsupported(error)) {
                throw error;
            }
            logger.warn("MongoDB transaction unavailable; using non-transactional fallback", {
                message: error instanceof Error ? error.message : String(error),
            });
            await fallback();
        } finally {
            await session.endSession();
        }
    }

    private async persistConfigEntries(
        entries: ConfigEntry[],
        userId?: Types.ObjectId
    ) {
        if (entries.length === 0) {
            return;
        }

        const operations = this.buildConfigBulkOperations(entries, userId);
        await this.runInTransactionOrFallback(
            async (session) => {
                await SystemConfigModel.bulkWrite(
                    operations,
                    { ordered: true, session }
                );
            },
            async () => {
                await SystemConfigModel.bulkWrite(
                    operations,
                    { ordered: true }
                );
            }
        );
    }

    private parseNumberValue(value: unknown): number | undefined {
        if (value === undefined || value === null || value === "") {
            return undefined;
        }

        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : undefined;
    }

    private parseSystemConfigState(value?: string): SystemConfigState {
        if (!value) {
            return {};
        }

        try {
            const parsed = JSON.parse(value);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
                return {};
            }
            return parsed as SystemConfigState;
        } catch (error) {
            logger.error("Error parsing systemConfig state:", error);
            return {};
        }
    }

    private normalizeSystemConfigState(state: SystemConfigState): SystemConfigState {
        const fontSize = this.parseNumberValue(state.fontSize);
        const keyExpiration = this.parseNumberValue(state.keyExpiration);
        return {
            ...(fontSize !== undefined ? { fontSize } : {}),
            ...(state.categoryPrefix !== undefined ? { categoryPrefix: state.categoryPrefix } : {}),
            ...(keyExpiration !== undefined ? { keyExpiration } : {}),
            ...(state.hisEndpoint !== undefined ? { hisEndpoint: state.hisEndpoint } : {}),
            ...(state.reportTemplate !== undefined ? { reportTemplate: state.reportTemplate } : {}),
            ...(Array.isArray(state.reportTemplates) ? { reportTemplates: state.reportTemplates } : {}),
        };
    }

    private buildLegacyConfigEntries(state: SystemConfigState): ConfigEntry[] {
        const entries: ConfigEntry[] = [];

        if (state.fontSize !== undefined) {
            entries.push({ key: "fontSize", value: state.fontSize.toString() });
        }
        if (state.categoryPrefix !== undefined) {
            entries.push({ key: "categoryPrefix", value: state.categoryPrefix });
        }
        if (state.keyExpiration !== undefined) {
            entries.push({ key: "keyExpiration", value: state.keyExpiration.toString() });
        }
        if (state.hisEndpoint !== undefined) {
            entries.push({ key: "hisEndpoint", value: state.hisEndpoint });
        }
        if (state.reportTemplate !== undefined) {
            entries.push({ key: DEFAULT_TEMPLATE_CONFIG_KEY, value: state.reportTemplate ?? "" });
        }
        if (state.reportTemplates !== undefined) {
            entries.push({ key: TEMPLATE_CONFIG_KEY, value: JSON.stringify(state.reportTemplates) });
        }

        return entries;
    }

    private async mirrorLegacyConfigEntries(
        entries: ConfigEntry[],
        userId?: Types.ObjectId,
        session?: ClientSession
    ) {
        if (entries.length === 0) {
            return;
        }

        await SystemConfigModel.bulkWrite(
            this.buildConfigBulkOperations(entries, userId),
            { ordered: true, ...(session ? { session } : {}) }
        );
    }

    private async loadSystemConfigState(): Promise<LoadedSystemConfigState> {
        const configs = await this.loadAllConfigDocuments();
        const dbConfig = configs.reduce((acc, curr) => {
            acc[curr.key] = curr.value;
            return acc;
        }, {} as Record<string, string>);

        const canonicalRawValue = dbConfig[SYSTEM_CONFIG_STATE_KEY];
        const canonicalState = this.parseSystemConfigState(canonicalRawValue);
        const legacyTemplates = this.parseReportTemplates(dbConfig[TEMPLATE_CONFIG_KEY]);
        const legacyReportTemplate = dbConfig[DEFAULT_TEMPLATE_CONFIG_KEY] || undefined;
        const legacyState: SystemConfigState = {
            ...(this.parseNumberValue(dbConfig.fontSize) !== undefined
                ? { fontSize: this.parseNumberValue(dbConfig.fontSize) }
                : {}),
            ...(dbConfig.categoryPrefix ? { categoryPrefix: dbConfig.categoryPrefix } : {}),
            ...(this.parseNumberValue(dbConfig.keyExpiration) !== undefined
                ? { keyExpiration: this.parseNumberValue(dbConfig.keyExpiration) }
                : {}),
            ...(dbConfig.hisEndpoint !== undefined ? { hisEndpoint: dbConfig.hisEndpoint } : {}),
            ...(legacyReportTemplate ? { reportTemplate: legacyReportTemplate } : {}),
            ...(legacyTemplates.length > 0 ? { reportTemplates: legacyTemplates } : {}),
        };

        return {
            state: this.normalizeSystemConfigState({
                ...legacyState,
                ...canonicalState,
            }),
            rawValue: canonicalRawValue,
            exists: canonicalRawValue !== undefined,
        };
    }

    private async loadAllConfigDocuments(): Promise<ISystemConfig[]> {
        return await SystemConfigModel.find();
    }

    private async saveSystemConfigStateWithCas(
        loaded: LoadedSystemConfigState,
        nextState: SystemConfigState,
        userId?: Types.ObjectId
    ) {
        const normalizedState = this.normalizeSystemConfigState(nextState);
        const nextRawValue = JSON.stringify(normalizedState);
        const legacyEntries = this.buildLegacyConfigEntries(normalizedState);
        let stale = false;

        const saveCanonical = async (session?: ClientSession) => {
            const query = loaded.exists
                ? { key: SYSTEM_CONFIG_STATE_KEY, value: loaded.rawValue }
                : { key: SYSTEM_CONFIG_STATE_KEY };

            const updated = await SystemConfigModel.findOneAndUpdate(
                query,
                this.buildConfigUpsert(SYSTEM_CONFIG_STATE_KEY, nextRawValue, userId),
                {
                    new: true,
                    upsert: !loaded.exists,
                    runValidators: true,
                    context: "query",
                    ...(session ? { session } : {}),
                }
            );

            if (!updated) {
                stale = true;
                return;
            }

            await this.mirrorLegacyConfigEntries(legacyEntries, userId, session);
        };

        const saveCanonicalFallback = async () => {
            const query = loaded.exists
                ? { key: SYSTEM_CONFIG_STATE_KEY, value: loaded.rawValue }
                : { key: SYSTEM_CONFIG_STATE_KEY };

            const updated = await SystemConfigModel.findOneAndUpdate(
                query,
                this.buildConfigUpsert(SYSTEM_CONFIG_STATE_KEY, nextRawValue, userId),
                {
                    new: true,
                    upsert: !loaded.exists,
                    runValidators: true,
                    context: "query",
                }
            );

            if (!updated) {
                stale = true;
                return;
            }

            try {
                await this.mirrorLegacyConfigEntries(legacyEntries, userId);
            } catch (error) {
                logger.warn("Failed to mirror legacy system config entries", {
                    error,
                });
            }
        };

        try {
            await this.runInTransactionOrFallback(saveCanonical, saveCanonicalFallback);
        } catch (error: any) {
            if (!loaded.exists && error?.code === 11000) {
                return false;
            }
            throw error;
        }

        return !stale;
    }

    private resolveSystemConfigDTO(state: SystemConfigState): ISystemConfigDTO {
        const envSystem = getEnvConfig().system;
        const defaultTemplate = state.reportTemplates?.find((template) => template.isDefault);
        return {
            fontSize: state.fontSize ?? envSystem.fontSize,
            categoryPrefix: state.categoryPrefix || envSystem.categoryPrefix,
            keyExpiration: state.keyExpiration ?? envSystem.keyExpiration,
            hisEndpoint: state.hisEndpoint ?? envSystem.hisEndpoint,
            reportTemplate: state.reportTemplate || defaultTemplate?.filename || envSystem.reportTemplate,
        };
    }

    private buildConfigUpsert(key: string, value: string, userId?: Types.ObjectId) {
        const now = new Date();
        return {
            $set: {
                value,
                ...(userId ? { updated_by: userId } : {}),
                updated_at: now,
            },
            $setOnInsert: {
                key,
                ...(userId ? { created_by: userId } : {}),
                created_at: now,
            },
        };
    }

    private async saveReportTemplatesWithCas(
        state: ReportTemplateState,
        templates: IReportTemplate[],
        userId?: Types.ObjectId,
        defaultFilename?: string
    ) {
        return await this.saveSystemConfigStateWithCas(
            {
                state: state.systemState,
                rawValue: state.rawValue,
                exists: state.exists,
            },
            {
                ...state.systemState,
                reportTemplates: templates,
                ...(defaultFilename !== undefined ? { reportTemplate: defaultFilename } : {}),
            },
            userId
        );
    }

    private async mutateReportTemplatesWithRetry<T>(
        userId: Types.ObjectId | undefined,
        mutation: (
            state: ReportTemplateState
        ) => Promise<{ templates: IReportTemplate[]; defaultFilename?: string; result: T }>
    ): Promise<T> {
        for (let attempt = 0; attempt < MAX_TEMPLATE_SAVE_RETRIES; attempt++) {
            const state = await this.loadReportTemplatesState();
            const { templates, defaultFilename, result } = await mutation(state);
            const saved = await this.saveReportTemplatesWithCas(
                state,
                templates,
                userId,
                defaultFilename
            );

            if (saved) {
                return result;
            }
        }

        throw new BadRequestError("Report templates changed concurrently. Please retry.");
    }

    private parseReportTemplates(value?: string): IReportTemplate[] {
        if (!value) {
            return [];
        }

        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch (parseError) {
            logger.error("Error parsing reportTemplates config:", parseError);
            return [];
        }
    }

    private async loadReportTemplates(): Promise<IReportTemplate[]> {
        return (await this.loadReportTemplatesState()).templates;
    }

    private async loadReportTemplatesState(): Promise<ReportTemplateState> {
        const systemState = await this.loadSystemConfigState();
        return {
            templates: systemState.state.reportTemplates ?? [],
            rawValue: systemState.rawValue,
            exists: systemState.exists,
            systemState: systemState.state,
        };
    }

    async getAllConfigs(): Promise<ISystemConfig[]> {
        return await SystemConfigModel.find({
            key: { $nin: Array.from(RESERVED_CONFIG_KEYS) },
        });
    }

    assertCustomConfigKey(key: string) {
        if (!CUSTOM_CONFIG_KEY_PATTERN.test(key)) {
            throw new BadRequestError("Invalid config key format");
        }

        if (RESERVED_CONFIG_KEYS.has(key)) {
            throw new BadRequestError("Reserved config key must be changed through dedicated endpoint");
        }
    }

    async getConfigByKey(key: string): Promise<ISystemConfig> {
        const config = await SystemConfigModel.findOne({ key });
        if (!config) {
            throw new NotFoundError(`Configuration with key ${key} not found`);
        }
        return config;
    }

    async setConfig(key: string, value: string, userId?: Types.ObjectId): Promise<ISystemConfig> {
        logger.info("Setting system config", { key });

        let existingConfig = await SystemConfigModel.findOne({ key });
        if (!existingConfig) {
            existingConfig = await SystemConfigModel.findOne({
                key: { $regex: new RegExp(`^${escapeRegExp(key)}$`, "i") },
            });
        }

        if (existingConfig) {
            const updated = await SystemConfigModel.findByIdAndUpdate(
                existingConfig._id,
                {
                    value,
                    ...(userId ? { updated_by: userId } : {}),
                },
                { new: true, runValidators: true }
            );
            return updated as ISystemConfig;
        }

        const created = await SystemConfigModel.findOneAndUpdate(
            { key },
            {
                $set: {
                    value,
                    ...(userId ? { updated_by: userId } : {}),
                },
                $setOnInsert: {
                    key,
                    ...(userId ? { created_by: userId } : {}),
                },
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                context: "query",
            }
        );

        return created as ISystemConfig;
    }

    async deleteConfig(key: string): Promise<void> {
        const result = await SystemConfigModel.deleteOne({ key });
        if (result.deletedCount === 0) {
            throw new NotFoundError(`Configuration with key ${key} not found`);
        }
    }

    async getSystemConfigDTO(): Promise<ISystemConfigDTO> {
        logger.debug("Getting system config DTO");

        const loadedState = await this.loadSystemConfigState();
        logger.debug("Report template loaded from database", {
            hasReportTemplate: Boolean(loadedState.state.reportTemplate),
        });

        const result = this.resolveSystemConfigDTO(loadedState.state);

        logger.debug("Final config DTO keys", { keys: Object.keys(result) });
        return result;
    }

    async getSystemConfigFromEnvOnly(): Promise<ISystemConfigDTO> {
        logger.debug("Getting system config from environment variables only");
        const envSystem = getEnvConfig().system;

        const result = {
            fontSize: envSystem.fontSize,
            categoryPrefix: envSystem.categoryPrefix,
            keyExpiration: envSystem.keyExpiration,
        };

        logger.debug("Final config from env only keys", { keys: Object.keys(result) });
        return result;
    }

    async updateSystemConfigDTO(configDTO: ISystemConfigDTO, userId?: Types.ObjectId): Promise<ISystemConfigDTO> {
        logger.info("Updating system config with DTO");

        const loadedState = await this.loadSystemConfigState();
        const nextState = this.normalizeSystemConfigState({
            ...loadedState.state,
            ...(configDTO.fontSize !== undefined ? { fontSize: configDTO.fontSize } : {}),
            ...(configDTO.categoryPrefix !== undefined ? { categoryPrefix: configDTO.categoryPrefix } : {}),
            ...(configDTO.keyExpiration !== undefined ? { keyExpiration: configDTO.keyExpiration } : {}),
            ...(configDTO.hisEndpoint !== undefined ? { hisEndpoint: configDTO.hisEndpoint } : {}),
        });

        logger.debug("System config state keys to update", { keys: Object.keys(configDTO) });
        const saved = await this.saveSystemConfigStateWithCas(loadedState, nextState, userId);
        if (!saved) {
            throw new BadRequestError("System config changed concurrently. Please retry.");
        }

        return this.resolveSystemConfigDTO(nextState);
    }

    async getDefaultReportTemplateFilename(): Promise<string | null> {
        return (await this.getSystemConfigDTO()).reportTemplate ?? null;
    }

    async getCategoryPrefix(defaultPrefix: string): Promise<string> {
        const loadedState = await this.loadSystemConfigState();
        return loadedState.state.categoryPrefix || getEnvConfig().system.categoryPrefix || defaultPrefix;
    }

    async saveReportTemplate(
        filename: string,
        templateName: string = "default",
        displayName: string = "Mau bao cao",
        isDefault: boolean = false,
        userId?: Types.ObjectId
    ): Promise<{ id: string; filename: string; displayName: string; isDefault: boolean }> {
        logger.info("Saving report template metadata", { isDefault });

        filename = path.basename(filename);
        const safeTemplateName = sanitizeTemplateLabel(templateName, "template");
        const safeDisplayName = sanitizeTemplateLabel(displayName, filename);
        const actualFilePath = resolveManagedTemplatePath(filename);

        if (!fs.existsSync(actualFilePath)) {
            logger.error("Report template file does not exist", { filename });
            throw new Error("Report template file is unavailable");
        }

        return await this.withReportTemplateLock(async () => {
            return await this.mutateReportTemplatesWithRetry(userId, async (state) => {
                let reportTemplates = state.templates;

                if (isDefault) {
                    reportTemplates = reportTemplates.map((template) => ({
                        ...template,
                        isDefault: false,
                    }));
                }

                const newTemplate: IReportTemplate = {
                    id: `${safeTemplateName}_${randomUUID()}`,
                    filename,
                    displayName: safeDisplayName,
                    isDefault,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                };

                reportTemplates.push(newTemplate);

                return {
                    templates: reportTemplates,
                    defaultFilename: isDefault ? filename : undefined,
                    result: {
                        id: newTemplate.id,
                        filename,
                        displayName: safeDisplayName,
                        isDefault,
                    },
                };
            });
        });
    }

    async getReportTemplates(): Promise<IReportTemplate[]> {
        try {
            return await this.loadReportTemplates();
        } catch (error) {
            logger.error("Error getting report templates:", error);
            throw error;
        }
    }

    async setDefaultReportTemplate(id: string, userId?: Types.ObjectId): Promise<IReportTemplate[]> {
        try {
            return await this.withReportTemplateLock(async () => {
                return await this.mutateReportTemplatesWithRetry(userId, async (state) => {
                    const templates = state.templates;
                    const templateIndex = templates.findIndex((template) => template.id === id);
                    if (templateIndex === -1) {
                        throw new NotFoundError(`Report template with ID ${id} not found`);
                    }

                    const updatedTemplates = templates.map((template, index) => ({
                        ...template,
                        isDefault: index === templateIndex,
                        updatedAt: new Date().toISOString(),
                    }));

                    const defaultTemplate = updatedTemplates[templateIndex];

                    return {
                        templates: updatedTemplates,
                        defaultFilename: defaultTemplate.filename,
                        result: updatedTemplates,
                    };
                });
            });
        } catch (error) {
            logger.error("Error setting default report template:", error);
            throw error;
        }
    }

    async deleteReportTemplate(id: string, userId?: Types.ObjectId): Promise<void> {
        try {
            await this.withReportTemplateLock(async () => {
                let templateToDelete: IReportTemplate | undefined;
                await this.mutateReportTemplatesWithRetry(userId, async (state) => {
                    const templates = state.templates;
                    const templateIndex = templates.findIndex((template) => template.id === id);
                    if (templateIndex === -1) {
                        throw new NotFoundError(`Report template with ID ${id} not found`);
                    }

                    templateToDelete = templates[templateIndex];
                    if (templateToDelete.isDefault) {
                        throw new BadRequestError("Cannot delete the default template. Set another template as default first.");
                    }

                    return {
                        templates: templates.filter((template) => template.id !== id),
                        result: undefined,
                    };
                });

                if (!templateToDelete) {
                    return;
                }

                const filePath = resolveManagedTemplatePath(templateToDelete.filename);
                if (fs.existsSync(filePath)) {
                    try {
                        await fs.promises.unlink(filePath);
                        logger.info("Successfully deleted report template file", { filename: templateToDelete.filename });
                    } catch (deleteError) {
                        logger.error("Error deleting report template file", {
                            filename: templateToDelete.filename,
                            error: deleteError,
                        });
                    }
                }
            });
        } catch (error) {
            logger.error("Error deleting report template:", error);
            throw error;
        }
    }

    async saveReportTemplateLegacy(filename: string, userId?: Types.ObjectId): Promise<{ filename: string; filePath: string }> {
        logger.info("Saving report template with legacy method");

        try {
            const result = await this.saveReportTemplate(
                filename,
                "default",
                "Mau bao cao mac dinh",
                true,
                userId
            );

            return {
                filename: result.filename,
                filePath: result.filename,
            };
        } catch (error) {
            logger.error("Error in legacy saveReportTemplate:", error);
            throw error;
        }
    }
}
