import { Router } from "express";
import { SystemConfigController } from "../controllers/system-config.controller";
import authMiddleware from "../../../middleware/auth.middleware";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";
import multer from "multer";
import { extname, resolve } from "path";
import { existsSync, mkdirSync } from "fs";
import { randomBytes } from "crypto";
import BadRequestError from "../../../errors/bad-request.error";
import { logger } from "../../../config/logger";

// Ensure uploads directory exists
try {
    const uploadsDir = './uploads/templates';
    mkdirSync(uploadsDir, { recursive: true });
} catch (err) {
    logger.error("Failed to create uploads directory", err);
}

// Configure multer storage
const storage = multer.diskStorage({
    destination: (_, __, cb) => {
        const uploadPath = resolve(process.cwd(), 'uploads', 'templates');

        if (!existsSync(uploadPath)) {
            logger.info("Creating upload templates directory");
            mkdirSync(uploadPath, { recursive: true });
        }

        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        // Get file extension
        const ext = extname(file.originalname).toLowerCase();

        const newFilename = `template_${Date.now()}_${randomBytes(8).toString("hex")}${ext}`;
        cb(null, newFilename);
    },
});

const upload = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit
    },
    fileFilter: (_, file, cb) => {

        // Report rendering currently supports DOCX templates only.
        const allowedExtensions = ['.docx'];
        const allowedMimes = new Set([
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/octet-stream',
        ]);
        const ext = extname(file.originalname).toLowerCase();
        if (allowedExtensions.includes(ext) && allowedMimes.has(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new BadRequestError('Invalid file type. Only DOCX files are allowed.') as any);
        }
    }
});

class SystemConfigRouter {
    public router: Router;
    private systemConfigController: SystemConfigController;

    constructor() {
        this.router = Router();
        this.systemConfigController = new SystemConfigController();
        this.initRoutes();
    }

    private initRoutes() {
        // Get all configs - admin only
        this.router.get(
            "/",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.systemConfigController.getAllConfigs)
        );

        // Get system config DTO - admin only
        this.router.get(
            "/system",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.systemConfigController.getSystemConfig)
        );

        // Get public system config from env only - no authentication required
        this.router.get(
            "/public",
            [],
            asyncHandler(this.systemConfigController.getPublicSystemConfig)
        );

        // Update system config DTO - admin only
        this.router.post(
            "/system",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.systemConfigController.updateSystemConfig)
        );

        // Upload report template - admin only
        // IMPORTANT: This route must be defined BEFORE the /:key routes to avoid conflicts
        this.router.post(
            "/report-template",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
                upload.single('file'),
            ],
            asyncHandler(this.systemConfigController.uploadReportTemplate)
        );

        // Get all report templates - admin only
        this.router.get(
            "/report-templates",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.systemConfigController.getTemplates)
        );

        // Set default report template - admin only
        this.router.post(
            "/report-templates/:id/default",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.systemConfigController.setDefaultTemplate)
        );

        // Delete report template - admin only
        this.router.delete(
            "/report-templates/:id",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.systemConfigController.deleteTemplate)
        );

        // Get config by key - admin only
        this.router.get(
            "/:key",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.systemConfigController.getConfigByKey)
        );

        // Set config - admin only
        this.router.post(
            "/:key",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.systemConfigController.setConfig)
        );

        // Delete config - admin only
        this.router.delete(
            "/:key",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.systemConfigController.deleteConfig)
        );
    }
}

export default new SystemConfigRouter().router;
