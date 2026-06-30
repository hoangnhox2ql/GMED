import { Router } from "express";
import { DeviceController } from "../controllers/device.controller";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";
import authMiddleware from "../../../middleware/auth.middleware";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";

class DeviceRouter {
    private readonly deviceController: DeviceController;
    public router: Router;

    constructor() {
        this.deviceController = new DeviceController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_DEVICES]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.listAllDevices)
        );

        this.router.get(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.GET_DEVICE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.getDeviceById)
        );

        this.router.post(
            "/",
            [
                authMiddleware,
                permissionMiddleware([Permissions.ADD_DEVICE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.createDevice)
        );

        this.router.post(
            "/test-connection",
            [
                authMiddleware,
                permissionMiddleware([Permissions.TEST_DEVICE_CONNECTION]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.testConnection)
        );

        this.router.post(
            "/:id/connect",
            [
                authMiddleware,
                permissionMiddleware([Permissions.CONNECT_DEVICE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.connectDevice)
        );

        this.router.post(
            "/:id/disconnect",
            [
                authMiddleware,
                permissionMiddleware([Permissions.CONNECT_DEVICE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.disconnectDevice)
        );

        this.router.post(
            "/:id/test-connection",
            [
                authMiddleware,
                permissionMiddleware([Permissions.TEST_DEVICE_CONNECTION]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.testConnectionExistingDevice)
        );

        this.router.put(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_DEVICE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.updateDevice)
        );

        this.router.delete(
            "/:id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.DELETE_DEVICE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.deleteDevice)
        );

        this.router.get(
            "/:id/test-indexes",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_DEVICE_TEST_INDEX]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.listDeviceTestIndices)
        );

        this.router.post(
            "/:id/test-indexes",
            [
                authMiddleware,
                permissionMiddleware([Permissions.ADD_DEVICE_TEST_INDEX]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.createDeviceTestIndex)
        );


        this.router.put(
            "/:id/test-indexes/:test_index_id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.EDIT_DEVICE_TEST_INDEX]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.updateDeviceTestIndex)
        );

        this.router.delete(
            "/:id/test-indexes/:test_index_id",
            [
                authMiddleware,
                permissionMiddleware([Permissions.DELETE_DEVICE_TEST_INDEX]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.deleteDeviceTestIndex)
        );

        this.router.post(
            "/:id/activate",
            [
                authMiddleware,
                permissionMiddleware([Permissions.CONNECT_DEVICE]),
                accessHistoryMiddleware,
            ],
            asyncHandler(this.deviceController.activateDevice)
        );
    }
}

export default new DeviceRouter().router;
