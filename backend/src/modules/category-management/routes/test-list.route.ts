import { Router } from "express";
import asyncHandler from "express-async-handler";

import { Permissions } from "../../../enums/permissions.enum";

import { TestListController } from "../controllers/test-list.controller";

import authMiddleware from "../../../middleware/auth.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";

class TestListRouter {
    private readonly testListController: TestListController;
    public router: Router;

    constructor() {
        this.testListController = new TestListController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_LISTS]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testListController.listAllTestLists)
        );

        this.router.get(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_TEST_LIST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testListController.getTestListById)
        );

        this.router.post(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.ADD_TEST_LIST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testListController.createTestList)
        );

        this.router.put(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_TEST_LIST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testListController.updateTestListById)
        );

        this.router.delete(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.DELETE_TEST_LIST]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testListController.deleteTestListById)
        );
    }
}

export default new TestListRouter().router;
