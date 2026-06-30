import { Request, Response } from "express";

import { DeviceService } from "../services/device.service";

import NotFoundError from "../../../errors/not-found.error";

import {
    CreateDeviceSchema,
    UpdateDeviceSchema,
    DeviceTestSchema,
    FindDeviceQuerySchema,
} from "../validations/device.validation";
import { idSchema } from "../../../validation/objectid.validation";
import {
    CreateDeviceTestIndexSchema,
    DeviceIdAndTestIndexIdSchema,
    FindDeviceTestIndexQuerySchema,
    UpdateDeviceTestIndexSchema,
} from "../validations/device-test-index.validation";

export class DeviceController {
    private readonly deviceService: DeviceService;

    constructor() {
        this.deviceService = new DeviceService();
    }

    createDevice = async (req: Request, res: Response): Promise<void> => {
        const userId = req.userData.userId;

        const deviceData = CreateDeviceSchema.parse(req.body);
        const device = await this.deviceService.createDevice(
            userId,
            deviceData
        );

        res.status(201).json({
            message: "Device created successfully",
            success: true,
            data: device,
        });
    };

    listAllDevices = async (req: Request, res: Response): Promise<void> => {
        const validatedQuery = FindDeviceQuerySchema.parse(req.query);

        const { total, devices } = await this.deviceService.listAllDevices(
            validatedQuery
        );

        const { page, limit } = validatedQuery;

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: devices,
            success: true,
        });
    };

    getDeviceById = async (req: Request, res: Response): Promise<void> => {
        const { id } = idSchema.parse(req.params);

        const device = await this.deviceService.getDeviceById(id);

        res.status(200).json({
            data: device,
            success: true,
        });
    };

    updateDevice = async (req: Request, res: Response): Promise<void> => {
        const userId = req.userData.userId;

        const { id } = idSchema.parse(req.params);

        const deviceData = UpdateDeviceSchema.parse(req.body);

        const device = await this.deviceService.updateDevice(
            userId,
            id,
            deviceData
        );

        if (!device) {
            throw new NotFoundError("Device not found");
        }

        res.status(200).json({
            message: "Cập nhật thiết bị thành công",
            success: true,
            data: device,
        });
    };

    testConnection = async (req: Request, res: Response): Promise<void> => {
        const deviceData = CreateDeviceSchema.parse(req.body);
        const userId = req.userData.userId;

        const device = await this.deviceService.testConnection(
            userId,
            deviceData
        );

        res.status(201).json({
            message: "Thiết bị đang đợi kết nối",
            success: true,
            data: device,
        });
    };

    connectDevice = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        await this.deviceService.connectDevice(id);

        res.status(200).json({
            message: "Kết nối thiết bị thành công",
            success: true,
        });
    };

    disconnectDevice = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        await this.deviceService.disconnectDevice(id);

        res.status(200).json({
            message: "Ngắt kết nối thiết bị thành công",
            success: true,
        });
    };

    deleteDevice = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        await this.deviceService.deleteDevice(id);

        res.status(200).json({
            message: "Xóa thiết bị thành công",
            success: true,
        });
    };

    activateDevice = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        const device = await this.deviceService.activateDevice(id);

        res.status(200).json({
            message: "Kích hoạt thiết bị thành công",
            success: true,
            data: device,
        });
    };
    listDeviceTestIndices = async (req: Request, res: Response): Promise<void> => {
        const { id } = idSchema.parse(req.params);
        const query = FindDeviceTestIndexQuerySchema.parse(req.query);

        const { total, data } = await this.deviceService.listDeviceTestIndices(id, query);

        res.status(200).json({
            success: true,
            page: query.page,
            limit: query.limit,
            total,
            data,
        });
    };

    createDeviceTestIndex = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const validatedData = CreateDeviceTestIndexSchema.parse(req.body);
        const userId = req.userData.userId;

        await this.deviceService.createDeviceTestIndex(
            userId,
            id,
            validatedData
        );

        res.status(201).json({
            message: "Chỉ số thiết bị được tạo thành công",
        });
    };

    updateDeviceTestIndex = async (req: Request, res: Response) => {
        const { id, test_index_id } = DeviceIdAndTestIndexIdSchema.parse(
            req.params
        );
        const validatedData = UpdateDeviceTestIndexSchema.parse(req.body);
        const userId = req.userData.userId;

        await this.deviceService.updateDeviceTestIndex(
            userId,
            id,
            test_index_id,
            validatedData
        );

        res.status(200).json({
            message: "Cập nhật chỉ số thiết bị thành công",
        });
    };

    deleteDeviceTestIndex = async (req: Request, res: Response) => {
        const { id, test_index_id } = DeviceIdAndTestIndexIdSchema.parse(
            req.params
        );

        await this.deviceService.deleteDeviceTestIndex(id, test_index_id);

        res.status(200).json({
            message: "Xóa chỉ số thiết bị thành công",
        });
    };

    testConnectionExistingDevice = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const userId = req.userData.userId;

        await this.deviceService.testConnectionExistingDevice(userId, id);

        res.status(200).json({
            message: "Thiết bị đang đợi kết quả trả về",
        });
    };
}
