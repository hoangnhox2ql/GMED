import BadGatewayError from "../../../errors/bad-gateway.error";
import ConflictError from "../../../errors/conflict.error";
import ForbiddenError from "../../../errors/forbidden.error";
import { DeviceStatus } from "../../../modules/device-management/enums/device.enum";
import { ConsoleService } from "../../../modules/console/services/console.service";
import { sendRequest } from "../../../utils/send-request";

jest.mock("../../../utils/send-request", () => ({
    sendRequest: jest.fn(),
}));

const mockedSendRequest = sendRequest as jest.MockedFunction<typeof sendRequest>;

describe("ConsoleService", () => {
    const consoleKeyData = {
        _id: "key-id",
        key_value: "aaaaaaaa...bbbb",
        exp: 30,
        status: 1,
        assigned_workstation: "ws-id",
    } as any;

    const createServiceWithMocks = () => {
        const service = new ConsoleService();
        const workstationRepository = {
            findWorkstationByName: jest.fn(),
            findWorkstationByLink: jest.fn(),
            create: jest.fn(),
        };
        const keyRepository = {
            updateByKeyValue: jest.fn(),
        };
        const deviceRepository = {
            findExtendedDeviceByDeviceCode: jest.fn(),
            updateDeviceByCode: jest.fn(),
        };

        (service as any).workstationRepository = workstationRepository;
        (service as any).keyRepository = keyRepository;
        (service as any).deviceRepository = deviceRepository;

        return {
            service,
            workstationRepository,
            keyRepository,
            deviceRepository,
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("rejects duplicate workstation names and links during console registration", async () => {
        const { service, workstationRepository } = createServiceWithMocks();

        workstationRepository.findWorkstationByName.mockResolvedValueOnce({
            _id: "existing",
        });

        await expect(
            service.createWorkstationFromConsole(
                { _id: "key-id", key_value: "key-value", exp: 30 } as any,
                {
                    name: "Analyzer workstation",
                    workstation_link: "http://workstation.local",
                }
            )
        ).rejects.toBeInstanceOf(ConflictError);

        workstationRepository.findWorkstationByName.mockResolvedValueOnce(null);
        workstationRepository.findWorkstationByLink.mockResolvedValueOnce({
            name: "Existing workstation",
        });

        await expect(
            service.createWorkstationFromConsole(
                { _id: "key-id", key_value: "key-value", exp: 30 } as any,
                {
                    name: "Analyzer workstation",
                    workstation_link: "http://workstation.local",
                }
            )
        ).rejects.toMatchObject({
            statusCode: 409,
            message:
                "Workstation link đã tồn tại với workstation Existing workstation",
        });
    });

    it("closes and reactivates checked devices that were previously active", async () => {
        const { service, deviceRepository } = createServiceWithMocks();
        mockedSendRequest.mockResolvedValue(undefined);
        deviceRepository.findExtendedDeviceByDeviceCode.mockResolvedValueOnce({
            device_code: "ANALYZER_01",
            status: DeviceStatus.CHECKING,
            old_status: DeviceStatus.ACTIVE,
            technical_link: {
                tcp_client: {
                    ip_address: "127.0.0.1",
                    port: 5000,
                },
            },
            workstation: {
                _id: "ws-id",
                workstation_link: "http://workstation.local",
            },
        });
        deviceRepository.updateDeviceByCode.mockResolvedValueOnce({
            device_code: "ANALYZER_01",
            status: DeviceStatus.ACTIVE,
        });

        const result = await service.createTestResultFromConsole(
            consoleKeyData,
            {
                check: true,
                results: {
                    barcode: "SMP001",
                    device_code: "ANALYZER_01",
                    data: [],
                },
            }
        );

        expect(result).toMatchObject({ status: DeviceStatus.ACTIVE });
        expect(mockedSendRequest.mock.calls.map(([url]) => url)).toEqual([
            "http://workstation.local/api/tcp/disconnect",
            "http://workstation.local/api/configsys/tcp/listdevice",
            "http://workstation.local/api/tcp/connect",
        ]);
        expect(deviceRepository.updateDeviceByCode).toHaveBeenCalledWith(
            "ANALYZER_01",
            {
                status: DeviceStatus.ACTIVE,
                old_status: null,
            }
        );
    });

    it("leaves checked devices inactive when old status was inactive", async () => {
        const { service, deviceRepository } = createServiceWithMocks();
        mockedSendRequest.mockResolvedValue(undefined);
        deviceRepository.findExtendedDeviceByDeviceCode.mockResolvedValueOnce({
            device_code: "ANALYZER_02",
            status: DeviceStatus.CHECKING,
            old_status: DeviceStatus.INACTIVE,
            technical_link: {
                serial: {
                    port: "COM1",
                },
            },
            workstation: {
                _id: "ws-id",
                workstation_link: "http://workstation.local",
            },
        });
        deviceRepository.updateDeviceByCode.mockResolvedValueOnce({
            device_code: "ANALYZER_02",
            status: DeviceStatus.INACTIVE,
        });

        const result = await service.createTestResultFromConsole(
            consoleKeyData,
            {
                check: true,
                results: {
                    barcode: "SMP002",
                    device_code: "ANALYZER_02",
                    data: [],
                },
            }
        );

        expect(result).toMatchObject({ status: DeviceStatus.INACTIVE });
        expect(mockedSendRequest).toHaveBeenCalledTimes(1);
        expect(deviceRepository.updateDeviceByCode).toHaveBeenCalledWith(
            "ANALYZER_02",
            {
                status: DeviceStatus.INACTIVE,
                old_status: null,
            }
        );
    });

    it("wraps non-HTTP check close failures as bad gateway", async () => {
        const { service, deviceRepository } = createServiceWithMocks();
        mockedSendRequest.mockRejectedValueOnce(new Error("ECONNRESET"));
        deviceRepository.findExtendedDeviceByDeviceCode.mockResolvedValueOnce({
            device_code: "ANALYZER_03",
            status: DeviceStatus.CHECKING,
            old_status: DeviceStatus.ACTIVE,
            technical_link: {
                tcp_server: {
                    ip_address: "0.0.0.0",
                    port: 7000,
                },
            },
            workstation: {
                _id: "ws-id",
                workstation_link: "http://workstation.local",
            },
        });

        await expect(
            service.createTestResultFromConsole(consoleKeyData, {
                check: true,
                results: {
                    barcode: "SMP003",
                    device_code: "ANALYZER_03",
                    data: [],
                },
            })
        ).rejects.toBeInstanceOf(BadGatewayError);
    });

    it("rejects console traffic for devices outside the assigned workstation", async () => {
        const { service, deviceRepository } = createServiceWithMocks();
        deviceRepository.findExtendedDeviceByDeviceCode.mockResolvedValueOnce({
            device_code: "ANALYZER_04",
            old_status: DeviceStatus.ACTIVE,
            technical_link: {
                tcp_client: {
                    ip_address: "127.0.0.1",
                    port: 5000,
                },
            },
            workstation: {
                _id: "other-ws-id",
                workstation_link: "http://workstation.local",
            },
        });

        await expect(
            service.createTestResultFromConsole(consoleKeyData, {
                check: true,
                results: {
                    barcode: "SMP004",
                    device_code: "ANALYZER_04",
                    data: [],
                },
            })
        ).rejects.toBeInstanceOf(ForbiddenError);

        expect(mockedSendRequest).not.toHaveBeenCalled();
    });

    it("rejects check=true payloads when the device is not checking", async () => {
        const { service, deviceRepository } = createServiceWithMocks();
        deviceRepository.findExtendedDeviceByDeviceCode.mockResolvedValueOnce({
            device_code: "ANALYZER_05",
            status: DeviceStatus.ACTIVE,
            old_status: DeviceStatus.ACTIVE,
            technical_link: {
                tcp_client: {
                    ip_address: "127.0.0.1",
                    port: 5000,
                },
            },
            workstation: {
                _id: "ws-id",
                workstation_link: "http://workstation.local",
            },
        });

        await expect(
            service.createTestResultFromConsole(consoleKeyData, {
                check: true,
                results: {
                    device_code: "ANALYZER_05",
                },
            })
        ).rejects.toMatchObject({
            statusCode: 409,
            message: "Thiết bị không ở trạng thái kiểm tra kết nối",
        });

        expect(mockedSendRequest).not.toHaveBeenCalled();
    });
});
