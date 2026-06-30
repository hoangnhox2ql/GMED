import { Router } from "express";
import asyncHandler from "express-async-handler";

import { TestResultController } from "../controllers/test-result.controller";
import authMiddleware from "../../../middleware/auth.middleware";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";

class TestResultRouter {
    private readonly testResultController: TestResultController;
    public router: Router;

    constructor() {
        this.testResultController = new TestResultController();
        this.router = Router();
        this.initRoutes();
    }    
    
    private initRoutes() {
        this.router.post(
            "/",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.ADD_TEST_RESULT]),
            ],
            asyncHandler(this.testResultController.createTestResult)
        );
        this.router.get(
            "/",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_RESULTS]),
            ],
            asyncHandler(this.testResultController.listAllTestResults)
        );
        this.router.put(
            "/:id/update-lab-indicators",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.EDIT_TEST_RESULT]),
            ],
            asyncHandler(this.testResultController.updateLabIndicatorValues)
        );
    }
}

export default new TestResultRouter().router;
