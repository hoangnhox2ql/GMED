import { Router } from "express";
import { SampleTypeController } from "../controllers/sample-type.controller";
import authMiddleware from "../../../middleware/auth.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";

class SampleTypeRouter {
    private readonly sampleTypeController: SampleTypeController;
    public router: Router;

    constructor() {
        this.sampleTypeController = new SampleTypeController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_SAMPLE_TYPES]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.sampleTypeController.listAllSampleTypes)
        );

        this.router.get(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_SAMPLE_TYPE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.sampleTypeController.getSampleTypeById)
        );

        this.router.post(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.ADD_SAMPLE_TYPE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.sampleTypeController.createSampleType)
        );

        this.router.put(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_SAMPLE_TYPE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.sampleTypeController.updateSampleTypeById)
        );

        this.router.delete(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.DELETE_SAMPLE_TYPE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.sampleTypeController.deleteSampleTypeById)
        );
    }
}

export default new SampleTypeRouter().router;
