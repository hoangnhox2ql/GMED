import { Router } from "express";
import { PermissionController } from "../controllers/permission.controller";
import asyncHandler from "express-async-handler";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import authMiddleware from "../../../middleware/auth.middleware";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";
import { csvUpload } from "../../../middleware/upload.middleware";

class PermissionRouter {
    private readonly permissionController: PermissionController;
    public router: Router;

    constructor() {
        this.permissionController = new PermissionController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/export-csv",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_PERMISSIONS]),
            ],
            asyncHandler(this.permissionController.exportPermissions)
        );

        this.router.post(
            "/import-csv",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.ADD_PERMISSION]),
                csvUpload.single("file"),
            ],
            asyncHandler(this.permissionController.importPermissions)
        );

        this.router.get(
            "/:id",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.GET_PERMISSION]),
            ],
            asyncHandler(this.permissionController.getPermissionById)
        );

        this.router.get(
            "/",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_PERMISSIONS]),
            ],
            asyncHandler(this.permissionController.listAllPermissions)
        );

        this.router.post(
            "/",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.ADD_PERMISSION]),
            ],
            asyncHandler(this.permissionController.createPermission)
        );

        this.router.put(
            "/:id",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.EDIT_PERMISSION]),
            ],
            asyncHandler(this.permissionController.updatePermission)
        );

        this.router.put(
            "/:id/change-status",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.CHANGE_STATUS_PERMISSION]),
            ],
            asyncHandler(this.permissionController.changePermissionStatus)
        );
    }
}

export default new PermissionRouter().router;
