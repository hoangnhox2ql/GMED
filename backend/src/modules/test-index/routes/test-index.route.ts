import { Router } from "express";
import { TestIndexController } from "../controllers/test-index.controller";
import authMiddleware from "../../../middleware/auth.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";

class TestIndexRouter {
    private readonly testIndexController: TestIndexController;
    public router: Router;

    constructor() {
        this.testIndexController = new TestIndexController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_INDICES]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testIndexController.listAllTestIndices)
        );

        this.router.get(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_TEST_INDEX]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testIndexController.getTestIndexById)
        );

        this.router.post(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.ADD_TEST_INDEX]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testIndexController.createTestIndex)
        );

        this.router.put(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_TEST_INDEX]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testIndexController.updateTestIndexById)
        );

        this.router.delete(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.DELETE_TEST_INDEX]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testIndexController.deleteTestIndexById)
        );
    }
}

export default new TestIndexRouter().router;
