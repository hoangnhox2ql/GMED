import { z } from "zod";

import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";

import { DeviceRepository } from "../repositories/device.repository";
import { SampleTypeRepository } from "../../sample-management/repositories/sample-type.repository";
import { WorkstationRepository } from "../repositories/workstation.repository";
import { TestIndexRepository } from "../../test-index/repositories/test-index.repository";

import { CreateDeviceSchema } from "../validations/device.validation";
import { ITechnicalLink } from "../interfaces/device.interface";

export class DeviceValidationService {
    private readonly deviceRepository: DeviceRepository;
    private readonly workstationRepository: WorkstationRepository;
    private readonly sampleTypeRepository: SampleTypeRepository;
    private readonly testIndexRepository: TestIndexRepository;

    constructor() {
        this.deviceRepository = new DeviceRepository();
        this.workstationRepository = new WorkstationRepository();
        this.sampleTypeRepository = new SampleTypeRepository();
        this.testIndexRepository = new TestIndexRepository();
    }

    async validateDeviceData(deviceData: z.infer<typeof CreateDeviceSchema>) {
        const { workstation, device_code, device_name, sample_type, technical_link } = deviceData;

        // Kiểm tra workstation
        const existingWorkstation = await this.validateWorkstationExists(workstation);

        // Kiểm tra mã thiết bị
        await this.validateDeviceCodeUniqueness(device_code);
        await this.validateDeviceNameUniqueness(device_name);

        // Kiểm tra tên thiết bị
        const existingDeviceName = await this.deviceRepository.findDeviceByName(device_name);
        if (existingDeviceName) {
            throw new ConflictError("Tên thiết bị đã tồn tại");
        }

        // Kiểm tra loại mẫu
        await this.validateSampleTypeExists(sample_type);

        // Kiểm tra TCP/IP
        await this.validateTcpIpUniqueness(technical_link);

        const { tcp_client, tcp_server } = technical_link;
        const ip_address = tcp_client?.ip_address || tcp_server?.ip_address;
        const port = tcp_client?.port || tcp_server?.port;

        if (ip_address && port) {
            const existingTcpIp = await this.deviceRepository.findDeviceByTcpIp(ip_address, port);
            if (existingTcpIp) {
                throw new ConflictError("Địa chỉ TCP IP đã tồn tại");
            }
        }

        return { existingWorkstation };
    }

    async validateDeviceCodeUniqueness(deviceCode: string, excludeId?: string) {
        const existingDevice = await this.deviceRepository.findDeviceByCode(deviceCode);

        if (
            existingDevice &&
            (!excludeId || existingDevice._id.toString() !== excludeId)
        ) {
            throw new ConflictError("Mã thiết bị đã tồn tại");
        }
    }

    async validateDeviceNameUniqueness(deviceName: string, excludeId?: string) {
        const existingDevice = await this.deviceRepository.findDeviceByName(deviceName);

        if (
            existingDevice &&
            (!excludeId || existingDevice._id.toString() !== excludeId)
        ) {
            throw new ConflictError("Tên thiết bị đã tồn tại");
        }
    }

    async validateTcpIpUniqueness(
        technicalLink?: ITechnicalLink,
        excludeId?: string
    ) {
        const endpoints = [
            technicalLink?.tcp_client,
            technicalLink?.tcp_server,
        ].filter(Boolean) as { ip_address: string; port: number }[];

        for (const endpoint of endpoints) {
            const existingTcpIp = await this.deviceRepository.findDeviceByTcpIp(
                endpoint.ip_address,
                endpoint.port
            );

            if (
                existingTcpIp &&
                (!excludeId || existingTcpIp._id.toString() !== excludeId)
            ) {
                throw new ConflictError("Địa chỉ TCP/IP đã tồn tại");
            }
        }
    }

    async validateWorkstationExists(workstationId: string) {
        const existingWorkstation = await this.workstationRepository.findById(workstationId);

        if (!existingWorkstation) {
            throw new NotFoundError("Workstation không tồn tại");
        }
        return existingWorkstation;
    }

    async validateSampleTypeExists(sampleTypeId: string) {
        const existingSampleType = await this.sampleTypeRepository.findById(sampleTypeId);

        if (!existingSampleType) {
            throw new NotFoundError("Loại mẫu không tồn tại");
        }
    }

    async validateTestIndexExists(testIndexId: string) {
        const existingTestIndex = await this.testIndexRepository.findById(testIndexId);

        if (!existingTestIndex) {
            throw new NotFoundError("Chỉ số xét nghiệm không tồn tại");
        }

        return existingTestIndex;
    }

    async validateDeviceTestIndexNotExists(deviceId: string, testIndexId: string) {
        const existingDeviceTestIndex = await this.deviceRepository.findDeviceByIdAndTestIndex(
            deviceId,
            testIndexId
        );

        if (existingDeviceTestIndex) {
            throw new ConflictError("Chỉ số trên thiết bị đã tồn tại");
        }
    }

    async validateDeviceExists(deviceId: string) {
        const device = await this.deviceRepository.findById(deviceId);

        if (!device) {
            throw new NotFoundError("Thiết bị không tồn tại");
        }

        return device;
    }
}
