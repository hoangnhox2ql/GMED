import { Router } from "express";
import { KeyController } from "../controllers/key.controller";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";
import authMiddleware from "../../../middleware/auth.middleware";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";

class KeyRouter {
    private readonly keyController: KeyController;
    public router: Router;

    constructor() {
        this.keyController = new KeyController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        // Route to list all keys
        this.router.get(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_KEYS]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.keyController.listAllKeys)
        );

        // Route to create a new key
        this.router.post(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.ADD_KEY]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.keyController.createKey)
        );

        this.router.put(
            "/:id/extend",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EXTEND_KEY]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.keyController.extendKey)
        );
        this.router.delete(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.DELETE_KEY]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.keyController.deleteKey)
        );
    }
}

export default new KeyRouter().router;
