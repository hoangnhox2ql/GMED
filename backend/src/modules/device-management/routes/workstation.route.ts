import { Router } from "express";
import { WorkstationController } from "../controllers/workstation.controller";
import authMiddleware from "../../../middleware/auth.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";

class WorkstationRouter {
    private readonly workstationController: WorkstationController;
    public router: Router;

    constructor() {
        this.workstationController = new WorkstationController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_WORKSTATIONS]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.workstationController.listAllWorkstations)
        );
        this.router.get(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_WORKSTATION]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.workstationController.getWorkstationById)
        );
        this.router.post(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.ADD_WORKSTATION]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.workstationController.createWorkstation)
        );
        this.router.post(
            "/:id/activate",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_WORKSTATION]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.workstationController.activateWorkstation)
        );

        this.router.post(
            "/:id/deactivate",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_WORKSTATION]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.workstationController.deactivateWorkstation)
        );

        this.router.put(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_WORKSTATION]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.workstationController.updateWorkstation)
        );
        this.router.delete(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.DELETE_WORKSTATION]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.workstationController.deleteWorkstation)
        );
    }
}

export default new WorkstationRouter().router;
