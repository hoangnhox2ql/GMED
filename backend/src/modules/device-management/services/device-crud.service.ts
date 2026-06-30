import mongoose, { Types } from "mongoose";
import { z } from "zod";

import { DeviceStatus } from "../enums/device.enum";

import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";

import { DeviceRepository } from "../repositories/device.repository";
import { WorkstationRepository } from "../repositories/workstation.repository";

import { buildSearchFilter, buildSortQuery } from "../../../utils/util";

import {
    CreateDeviceSchema,
    FindDeviceQuerySchema,
    UpdateDeviceSchema,
} from "../validations/device.validation";
import { dot } from "dot-object";
import { SampleModel } from "../../sample-management/models/sample.model";
import { DeviceModel } from "../models/device.model";

const DEVICE_SORT_FIELDS = [
    "device_code",
    "device_name",
    "supplier",
    "status",
    "created_at",
    "updated_at",
] as const;

const getObjectIdString = (value: any) =>
    value?._id?.toString?.() ?? value?.toString?.();

export class DeviceCRUDService {
    private readonly deviceRepository: DeviceRepository;
    private readonly workstationRepository: WorkstationRepository;

    constructor() {
        this.deviceRepository = new DeviceRepository();
        this.workstationRepository = new WorkstationRepository();
    }

    async createDevice(
        userId: any,
        deviceData: z.infer<typeof CreateDeviceSchema>
    ) {
        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const [device] = await this.deviceRepository.createWithTransaction(
                {
                    ...deviceData,
                    status: DeviceStatus.NOT_CHECKED,
                    sample_type: new Types.ObjectId(deviceData.sample_type),
                    workstation: new Types.ObjectId(deviceData.workstation),
                    created_by: new Types.ObjectId(userId),
                },
                session
            );

            await this.workstationRepository.updateById(
                deviceData.workstation,
                {
                    $addToSet: { devices: device._id },
                },
                session
            );

            await session.commitTransaction();
            return device;
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            await session.endSession();
        }
    }

    async listAllDevices(query: z.infer<typeof FindDeviceQuerySchema>) {
        const { search, sort, page, limit, sample_type, supplier, status } =
            query;
        const filter = buildSearchFilter(
            search,
            ["device_code", "device_name"],
            { sample_type, supplier, status }
        );

        const sortOptions = buildSortQuery(sort, DEVICE_SORT_FIELDS);

        const total = await this.deviceRepository.count(filter);
        const devices = await this.deviceRepository.findAll(
            filter,
            sortOptions,
            page,
            limit
        );
        return { total, devices };
    }

    async getDeviceById(id: string) {
        const device = await this.deviceRepository.findExtendedDeviceById(id);
        if (!device) {
            throw new NotFoundError("Thiết bị không tồn tại");
        }
        return device;
    }

    async updateDevice(
        userId: any,
        id: string,
        deviceData: z.infer<typeof UpdateDeviceSchema>
    ) {
        // Chuẩn hóa sample_type cho update
        const currentDevice = await DeviceModel.findById(id).lean();
        if (!currentDevice) {
            throw new NotFoundError("Device not found");
        }

        const sampleTypeChanged =
            (deviceData as any).sample_type &&
            currentDevice.sample_type?.toString() !==
                (deviceData as any).sample_type;
        const workstationChanged =
            (deviceData as any).workstation &&
            currentDevice.workstation?.toString() !==
                (deviceData as any).workstation;
        const codeChanged =
            deviceData.device_code &&
            deviceData.device_code !== currentDevice.device_code;
        const technicalLinkChanged = Boolean(deviceData.technical_link);

        const requiresIdleDevice =
            sampleTypeChanged ||
            workstationChanged ||
            codeChanged ||
            technicalLinkChanged;

        if (requiresIdleDevice) {
            const isDeviceBusy =
                currentDevice.status === DeviceStatus.ACTIVE ||
                currentDevice.status === DeviceStatus.CHECKING;
            const isUsedBySample = await SampleModel.exists({
                devices: new Types.ObjectId(id),
            });

            if (isDeviceBusy || isUsedBySample) {
                throw new ConflictError(
                    "Không thể thay đổi cấu hình thiết bị đang hoạt động hoặc đã được sử dụng"
                );
            }
        }

        // Atomic guard: when the change requires an idle device, only apply the
        // write while the device is still idle, so it cannot be reconfigured
        // after a concurrent request moved it to ACTIVE/CHECKING (the busy
        // pre-check above is just a fast-fail for the common case).
        const idleGuard = requiresIdleDevice
            ? { status: { $nin: [DeviceStatus.ACTIVE, DeviceStatus.CHECKING] } }
            : {};

        const updateObj = {
            ...dot(deviceData),
            updated_by: new Types.ObjectId(userId),
        };
        if ((deviceData as any).sample_type) {
            updateObj.sample_type = new Types.ObjectId(
                (deviceData as any).sample_type
            );
        }
        if ((deviceData as any).workstation) {
            updateObj.workstation = new Types.ObjectId(
                (deviceData as any).workstation
            );
        }

        if (!workstationChanged) {
            const device = await this.deviceRepository.update(
                { _id: id, ...idleGuard },
                updateObj
            );
            if (!device) {
                throw requiresIdleDevice
                    ? new ConflictError(
                          "Không thể thay đổi cấu hình thiết bị đang hoạt động hoặc đã được sử dụng"
                      )
                    : new NotFoundError("Device not found");
            }
            return device;
        }

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const device = await this.deviceRepository.update(
                { _id: id, ...idleGuard },
                updateObj,
                session
            );
            if (!device) {
                throw new ConflictError(
                    "Không thể thay đổi cấu hình thiết bị đang hoạt động hoặc đã được sử dụng"
                );
            }

            await this.workstationRepository.updateById(
                getObjectIdString(currentDevice.workstation),
                { $pull: { devices: new Types.ObjectId(id) } },
                session
            );
            await this.workstationRepository.updateById(
                (deviceData as any).workstation,
                { $addToSet: { devices: new Types.ObjectId(id) } },
                session
            );

            await session.commitTransaction();
            return device;
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            await session.endSession();
        }
    }

    async deleteDevice(id: string) {
        const device = await this.deviceRepository.findExtendedDeviceById(id);

        if (!device) {
            throw new NotFoundError("Device not found");
        }

        if (
            device.status === DeviceStatus.ACTIVE ||
            device.status === DeviceStatus.CHECKING
        ) {
            throw new ConflictError(
                "Không thể xóa thiết bị đang hoạt động hoặc đang kiểm tra"
            );
        }

        const isUsedBySample = await SampleModel.exists({
            devices: new Types.ObjectId(id),
        });
        if (isUsedBySample) {
            throw new ConflictError("Không thể xóa thiết bị đã được sử dụng");
        }

        if (device.status === DeviceStatus.ACTIVE) {
            throw new ConflictError(
                "Thiết bị đang hoạt động. Không thể xóa thiết bị này"
            );
        }

        // TODO: Gọi API xóa thiết bị trong hệ thống.

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const result = await this.deviceRepository.deleteById(id, session);
            if (result.deletedCount === 0) {
                throw new NotFoundError("Device not found");
            }

            await this.workstationRepository.updateById(
                getObjectIdString(device.workstation),
                { $pull: { devices: new Types.ObjectId(id) } },
                session
            );

            await session.commitTransaction();
            return result;
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            await session.endSession();
        }
    }

    async updateDeviceStatus(
        id: string,
        status: number,
        oldStatus?: number | null,
        userId?: string,
        expectedStatus?: number
    ) {
        const updateData: any = { status };

        if (oldStatus !== undefined) {
            updateData.old_status = oldStatus;
        }

        if (userId) {
            updateData.updated_by = new Types.ObjectId(userId);
        }

        if (expectedStatus !== undefined && expectedStatus !== null) {
            // Atomic conditional transition: only applies while the device is
            // still in the expected status, so two concurrent transitions cannot
            // both win (returns null when the status already changed).
            return await this.deviceRepository.update(
                { _id: id, status: expectedStatus },
                updateData
            );
        }

        return await this.deviceRepository.updateById(id, updateData);
    }

    async findDeviceById(id: string) {
        return await this.deviceRepository.findExtendedDeviceById(id);
    }

    async findDeviceByCode(deviceCode: string) {
        return await this.deviceRepository.findDeviceByCode(deviceCode);
    }

    async findDeviceByName(deviceName: string) {
        return await this.deviceRepository.findDeviceByName(deviceName);
    }

    async findDeviceByTcpIp(ipAddress: string, port: number) {
        return await this.deviceRepository.findDeviceByTcpIp(ipAddress, port);
    }
}
