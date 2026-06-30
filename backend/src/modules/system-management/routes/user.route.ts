import { Router } from "express";
import { UserController } from "../controllers/user.controller";
import asyncHandler from "express-async-handler";
import authMiddleware from "../../../middleware/auth.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";
import { csvUpload } from "../../../middleware/upload.middleware";

class UserRouter {
    private readonly userController: UserController;
    public router: Router;

    constructor() {
        this.userController = new UserController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/export-csv",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_USERS]),
            ],
            asyncHandler(this.userController.exportUsers)
        );

        this.router.post(
            "/import-csv",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.ADD_USER]),
                csvUpload.single("file"),
            ],
            asyncHandler(this.userController.importUsers)
        );

        this.router.get(
            "/:id",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.GET_USER]),
            ],
            asyncHandler(this.userController.getUserById)
        );

        this.router.get(
            "/",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_USERS]),
            ],
            asyncHandler(this.userController.listAllUsers)
        );

        this.router.post(
            "/",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.ADD_USER]),
            ],
            asyncHandler(this.userController.createUser)
        );

        this.router.put(
            "/change-many-status",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.CHANGE_STATUS_USER]),
            ],
            asyncHandler(this.userController.changeManyUserStatus)
        );

        this.router.put(
            "/:id",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.EDIT_USER]),
            ],
            asyncHandler(this.userController.updateUser)
        );

        this.router.put(
            "/:id/change-status",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.CHANGE_STATUS_USER]),
            ],
            asyncHandler(this.userController.changeUserStatus)
        );
    }
}

export default new UserRouter().router;
