import { Router } from "express";
import authMiddleware from "../../../middleware/auth.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";
import { SampleController } from "../controllers/sample.controller";

class SampleRouter {
    private readonly sampleController: SampleController;
    public router: Router;

    constructor() {
        this.sampleController = new SampleController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_REQUESTS]),
            ],
            asyncHandler(this.sampleController.getSamplesByStatus)
        );
        
        this.router.get(
            "/device-usage-stats",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_REQUESTS]),
            ],
            asyncHandler(this.sampleController.getDeviceUsageStats)
        );
        
        // this.router.get(
        //     "/count/not-sampled",
        //     [
        //         authMiddleware,
        //         accessHistoryMiddleware,
        //         permissionMiddleware([Permissions.LIST_ALL_TEST_REQUESTS]),
        //     ],
        //     asyncHandler(this.sampleController.countSamplesNotCollected)
        // );
        // this.router.get(
        //     "/count/not-analyzed",
        //     [
        //         authMiddleware,
        //         accessHistoryMiddleware,
        //         permissionMiddleware([Permissions.LIST_ALL_TEST_REQUESTS]),
        //     ],
        //     asyncHandler(this.sampleController.countSamplesNotAnalyzed)
        // );
        // this.router.get(
        //     "/count/waiting-for-result",
        //     [
        //         authMiddleware,
        //         accessHistoryMiddleware,
        //         permissionMiddleware([Permissions.LIST_ALL_TEST_REQUESTS]),
        //     ],
        //     asyncHandler(this.sampleController.countSamplesWaitingForResult)
        // );
        this.router.put(
            "/analyze/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_SAMPLE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.sampleController.analyzeSample)
        );
        this.router.post(
            "/record",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_SAMPLE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.sampleController.recordSample)
        );
        this.router.post(
            "/update-appointment",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_SAMPLE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.sampleController.updateSampleAppointment)
        );
        this.router.post(
            "/cancel",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_SAMPLE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.sampleController.cancelSample)
        );
    }
}

export default new SampleRouter().router;
