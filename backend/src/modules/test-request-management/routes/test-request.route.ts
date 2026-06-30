import { Router } from "express";
import { TestRequestController } from "../controllers/test-request.controller";
import authMiddleware from "../../../middleware/auth.middleware";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";
import hisAuthMiddleware from "../middleware/his-auth.middleware";

class TestRequestRouter {
    private readonly testRequestController: TestRequestController;
    public router: Router;

    constructor() {
        this.testRequestController = new TestRequestController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_REQUESTS]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testRequestController.listAllTestRequests)
        );

        this.router.get(
            "/overview",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_REQUESTS]),
            ],
            asyncHandler(this.testRequestController.overview)
        );

        this.router.get(
            "/stats",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_REQUESTS]),
            ],
            asyncHandler(this.testRequestController.getTestRequestStats)
        );

        this.router.get(
            "/services-ratio",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_REQUESTS]),
            ],
            asyncHandler(this.testRequestController.getTestServicesRatio)
        );

        this.router.get(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_TEST_REQUEST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testRequestController.getTestRequest)
        );

        this.router.get(
            "/:id/details",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_TEST_REQUEST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testRequestController.getTestRequestDetails)
        );

        this.router.get(
            "/:id/export",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_TEST_REQUEST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testRequestController.exportDoc)
        );

        this.router.get(
            "/sample/:sampleCode",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_TEST_REQUEST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(
                this.testRequestController.getTestRequestDetailsWithSample
            )
        );

        // this.router.get(
        //     "/count/today",
        //     [
        //         authMiddleware,
        //         accessHistoryMiddleware,
        //         permissionMiddleware([Permissions.GET_TEST_REQUEST]),
        //     ],
        //     asyncHandler(this.testRequestController.countTestRequestsToday)
        // );

        this.router.post(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.ADD_TEST_REQUEST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testRequestController.createTestRequest)
        );

        this.router.post(
            "/his",
            [accessHistoryMiddleware, hisAuthMiddleware],
            asyncHandler(this.testRequestController.createTestRequestFromHIS)
        );

        this.router.put(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_TEST_REQUEST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testRequestController.updateTestRequest)
        );

        this.router.post(
            "/cancel-test-list",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_TEST_REQUEST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testRequestController.cancelTestList)
        );
    }
}

export default new TestRequestRouter().router;
