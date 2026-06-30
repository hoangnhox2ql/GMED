import { Router } from "express";
import { FileDownloadController } from "../controllers/file-download.controller";
import asyncHandler from "express-async-handler";
import authMiddleware from "../middleware/auth.middleware";
import accessHistoryMiddleware from "../middleware/access_log.middleware";
import { permissionMiddleware } from "../middleware/permission.middleware";
import { Permissions } from "../enums/permissions.enum";

class FileDownloadRouter {
    private readonly fileDownloadController: FileDownloadController;
    public router: Router;

    constructor() {
        this.fileDownloadController = new FileDownloadController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/templates/:fileName",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.fileDownloadController.downloadTemplateFile)
        );

        this.router.post(
            "/templates",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.MANAGE_SYSTEM_CONFIG]),
            ],
            asyncHandler(this.fileDownloadController.downloadTemplateFilePost)
        );
    }
}

export default new FileDownloadRouter().router;
