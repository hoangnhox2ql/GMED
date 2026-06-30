import { Router } from "express";
import asyncHandler from "express-async-handler";
import { TestResultController } from "../../test-request-management/controllers/test-result.controller";
import { WorkstationController } from "../../device-management/controllers/workstation.controller";
import keyAuthMiddleware from "../../device-management/middleware/key-auth.middleware";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";
import { ConsoleController } from "../controllers/console.controller";

class ConsoleRouter {
    private readonly consoleController: ConsoleController;
    public router: Router;

    constructor() {
        this.consoleController = new ConsoleController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        // Route to create a workstation
        this.router.post(
            "/workstations",
            accessHistoryMiddleware,
            keyAuthMiddleware(true), // Middleware to validate API Key (for workstation creation)
            asyncHandler(this.consoleController.createWorkstationFromConsole)
        );

        // Route to create a test result
        this.router.post(
            "/test-results",
            accessHistoryMiddleware,
            keyAuthMiddleware(false), // Middleware to validate API Key (for test results)
            asyncHandler(this.consoleController.createTestResultFromConsole)
        );

        // Route to get device test index mapping
        this.router.post(
            "/device-test-index",
            accessHistoryMiddleware,
            keyAuthMiddleware(false), // Middleware to validate API Key (for device test index)
            asyncHandler(this.consoleController.getDeviceTestIndexFromConsole)
        );
    }
}

export default new ConsoleRouter().router;
