import { Router } from "express";
import { TestCatalogueController } from "../controllers/test-catalogue.controller";
import authMiddleware from "../../../middleware/auth.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";

class TestCatalogueRouter {
    private readonly testCatalogueController: TestCatalogueController;
    public router: Router;

    constructor() {
        this.testCatalogueController = new TestCatalogueController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_TEST_CATALOGUES]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testCatalogueController.listAllTestCatalogues)
        );

        this.router.get(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_TEST_CATALOGUE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testCatalogueController.getTestCatalogueById)
        );

        this.router.post(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.ADD_TEST_CATALOGUE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testCatalogueController.createTestCatalogue)
        );

        this.router.put(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_TEST_CATALOGUE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testCatalogueController.updateTestCatalogueById)
        );

        this.router.delete(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.DELETE_TEST_CATALOGUE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.testCatalogueController.deleteTestCatalogueById)
        );
    }
}

export default new TestCatalogueRouter().router;
