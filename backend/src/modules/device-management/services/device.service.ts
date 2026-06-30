import { z } from "zod";

import { DeviceStatus } from "../enums/device.enum";

import BadRequestError from "../../../errors/bad-request.error";
import NotFoundError from "../../../errors/not-found.error";

import {
    CreateDeviceSchema,
    FindDeviceQuerySchema,
    UpdateDeviceSchema,
} from "../validations/device.validation";
import {
    CreateDeviceTestIndexSchema,
    UpdateDeviceTestIndexSchema,
} from "../validations/device-test-index.validation";

// Import các service con
import { DeviceValidationService } from "./device-validation.service";
import { DeviceConnectionService } from "./device-connection.service";
import { DeviceTestIndexService } from "./device-test-index.service";
import { DeviceCRUDService } from "./device-crud.service";

export class DeviceService {
    private readonly validationService: DeviceValidationService;
    private readonly connectionService: DeviceConnectionService;
    private readonly testIndexService: DeviceTestIndexService;
    private readonly crudService: DeviceCRUDService;

    constructor() {
        this.validationService = new DeviceValidationService();
        this.connectionService = new DeviceConnectionService();
        this.testIndexService = new DeviceTestIndexService();
        this.crudService = new DeviceCRUDService();
    }

    // Delegate validation to validation service
    private async validateDeviceData(
        deviceData: z.infer<typeof CreateDeviceSchema>
    ) {
        return await this.validationService.validateDeviceData(deviceData);
    }

    // Delegate connection operations to connection service
    private async checkDeviceConnection(
        deviceCode: string,
        workstationLink: string,
        technicalLink: any
    ) {
        return await this.connectionService.checkDeviceConnection(
            deviceCode,
            workstationLink,
            technicalLink
        );
    }

    private async connectToDevice(
        workstationLink: string,
        technicalLink: any
    ) {
        return await this.connectionService.connectToDevice(
            workstationLink,
            technicalLink
        );
    }

    createDevice = async (
        userId: any,
        deviceData: z.infer<typeof CreateDeviceSchema>
    ) => {
        // Xác thực dữ liệu đầu vào
        await this.validateDeviceData(deviceData);

        // Delegate to CRUD service
        return await this.crudService.createDevice(userId, deviceData);
    };

    listAllDevices = async (query: z.infer<typeof FindDeviceQuerySchema>) => {
        return await this.crudService.listAllDevices(query);
    };

    getDeviceById = async (id: string) => {
        return await this.crudService.getDeviceById(id);
    };

    updateDevice = async (
        userId: any,
        id: string,
        deviceData: z.infer<typeof UpdateDeviceSchema>
    ) => {
        // Validate device code uniqueness if provided
        if (deviceData.device_code) {
            await this.validationService.validateDeviceCodeUniqueness(
                deviceData.device_code,
                id
            );
        }

        if (deviceData.device_name) {
            await this.validationService.validateDeviceNameUniqueness(
                deviceData.device_name,
                id
            );
        }

        // Validate sample type if provided
        if ((deviceData as any).sample_type) {
            await this.validationService.validateSampleTypeExists(
                (deviceData as any).sample_type
            );
        }

        if ((deviceData as any).workstation) {
            await this.validationService.validateWorkstationExists(
                (deviceData as any).workstation
            );
        }

        if (deviceData.technical_link) {
            await this.validationService.validateTcpIpUniqueness(
                deviceData.technical_link,
                id
            );
        }

        // Delegate to CRUD service
        return await this.crudService.updateDevice(userId, id, deviceData);
    };

    testConnection = async (
        userId: any,
        deviceData: z.infer<typeof CreateDeviceSchema>
    ) => {
        // Xác thực dữ liệu đầu vào
        const { existingWorkstation } = await this.validateDeviceData(deviceData);

        // Tạo thiết bị ở trạng thái kiểm tra
        const device = await this.crudService.createDevice(userId, deviceData);

        // Update old status
        const checkingDevice = await this.crudService.updateDeviceStatus(
            device._id.toString(),
            DeviceStatus.CHECKING,
            deviceData.status,
            userId
        );

        try {
            // Kiểm tra kết nối với thiết bị sau khi backend đã sẵn sàng nhận check=true
            await this.checkDeviceConnection(
                deviceData.device_code,
                existingWorkstation.workstation_link,
                deviceData.technical_link
            );
        } catch (error) {
            await this.crudService.updateDeviceStatus(
                device._id.toString(),
                DeviceStatus.NOT_CHECKED,
                null,
                userId
            );

            try {
                await this.crudService.deleteDevice(device._id.toString());
            } catch {
                // Best-effort cleanup; preserve the original workstation error.
            }

            throw error;
        }

        return checkingDevice;
    };

    connectDevice = async (id: string) => {
        const device = await this.crudService.findDeviceById(id);

        if (!device) {
            throw new NotFoundError("Device not found");
        }

        const { workstation, technical_link } = device;

        await this.connectToDevice(
            workstation.workstation_link,
            technical_link
        );

        return await this.crudService.updateDeviceStatus(id, DeviceStatus.ACTIVE);
    };

    disconnectDevice = async (id: string) => {
        const device = await this.crudService.findDeviceById(id);

        if (!device) {
            throw new NotFoundError("Device not found");
        }

        const { workstation, technical_link, device_code } = device;

        await this.connectionService.disconnectDevice(
            workstation.workstation_link,
            technical_link,
            device_code
        );

        return await this.crudService.updateDeviceStatus(id, DeviceStatus.INACTIVE);
    };

    deleteDevice = async (id: string) => {
        return await this.crudService.deleteDevice(id);
    };

    createDeviceTestIndex = async (
        userId: string,
        device_id: string,
        data: z.infer<typeof CreateDeviceTestIndexSchema>
    ) => {
        return await this.testIndexService.createDeviceTestIndex(
            userId,
            device_id,
            data
        );
    };

    listDeviceTestIndices = async (
        deviceId: string,
        params: { page?: number; limit?: number; search?: string }
    ) => {
        return await this.testIndexService.listDeviceTestIndices(deviceId, params);
    };


    updateDeviceTestIndex = async (
        userId: string,
        deviceId: string,
        testIndexId: string,
        data: z.infer<typeof UpdateDeviceTestIndexSchema>
    ) => {
        return await this.testIndexService.updateDeviceTestIndex(
            userId,
            deviceId,
            testIndexId,
            data
        );
    };

    deleteDeviceTestIndex = async (deviceId: string, testIndexId: string) => {
        return await this.testIndexService.deleteDeviceTestIndex(deviceId, testIndexId);
    };

    testConnectionExistingDevice = async (userId: string, deviceId: string) => {
        const device = await this.crudService.findDeviceById(deviceId);

        if (!device) {
            throw new NotFoundError("Không tìm thấy thiết bị");
        }

        if (device.status === DeviceStatus.NOT_CHECKED) {
            // Atomic NOT_CHECKED -> CHECKING; null means another request already
            // moved it, so the CHECKING guard is not bypassed.
            const checkingDevice = await this.crudService.updateDeviceStatus(
                deviceId,
                DeviceStatus.CHECKING,
                null,
                userId,
                DeviceStatus.NOT_CHECKED
            );

            if (!checkingDevice) {
                throw new BadRequestError(
                    "Thiết bị đang trong quá trình kiểm tra kết nối hoặc trạng thái vừa thay đổi"
                );
            }

            try {
                // Kiểm tra kết nối với thiết bị sau khi backend đã sẵn sàng nhận check=true
                await this.checkDeviceConnection(
                    device.device_code,
                    device.workstation.workstation_link,
                    device.technical_link
                );
            } catch (error) {
                await this.crudService.updateDeviceStatus(
                    deviceId,
                    DeviceStatus.NOT_CHECKED,
                    null,
                    userId,
                    DeviceStatus.CHECKING
                );
                throw error;
            }

            return checkingDevice;
        } else if (device.status === DeviceStatus.ACTIVE) {
            const checkingDevice = await this.crudService.updateDeviceStatus(
                deviceId,
                DeviceStatus.CHECKING,
                DeviceStatus.ACTIVE,
                userId,
                DeviceStatus.ACTIVE
            );

            if (!checkingDevice) {
                throw new BadRequestError(
                    "Thiết bị đang trong quá trình kiểm tra kết nối hoặc trạng thái vừa thay đổi"
                );
            }

            try {
                await this.checkDeviceConnection(
                    device.device_code,
                    device.workstation.workstation_link,
                    device.technical_link
                );
            } catch (error) {
                await this.crudService.updateDeviceStatus(
                    deviceId,
                    DeviceStatus.ACTIVE,
                    null,
                    userId,
                    DeviceStatus.CHECKING
                );
                throw error;
            }

            return checkingDevice;
        } else if (device.status === DeviceStatus.INACTIVE) {
            throw new BadRequestError(
                "Thiết bị đang ở trạng thái không hoạt động. Không thể kiểm tra kết nối"
            );
        } else if (device.status === DeviceStatus.CHECKING) {
            throw new BadRequestError(
                "Thiết bị đang trong quá trình kiểm tra kết nối"
            );
        }
    };
    activateDevice = async (id: string) => {
        const device = await this.crudService.findDeviceById(id);

        if (!device) {
            throw new NotFoundError("Device not found");
        }

        const { workstation, technical_link, device_code } = device;

        await this.connectionService.activateDeviceConnection(
            workstation.workstation_link,
            technical_link,
            device_code
        );

        // Cập nhật trạng thái thiết bị sang ACTIVE
        return await this.crudService.updateDeviceStatus(id, DeviceStatus.ACTIVE);
    };
}
