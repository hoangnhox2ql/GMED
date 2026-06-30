import BadRequestError from "../../../errors/bad-request.error";
import BadGatewayError from "../../../errors/bad-gateway.error";
import { DeviceConnectionService } from "../../../modules/device-management/services/device-connection.service";
import { sendRequest } from "../../../utils/send-request";

jest.mock("../../../utils/send-request", () => ({
    sendRequest: jest.fn(),
}));

const mockedSendRequest = sendRequest as jest.MockedFunction<typeof sendRequest>;

describe("DeviceConnectionService", () => {
    const workstationLink = "http://workstation.local";
    const technicalLink = {
        serial: {
            port: "COM1",
            baud_rate: 9600,
            parity: 0,
            data_bits: 8,
            stop_bits: 1,
        },
        tcp_client: {
            ip_address: "10.10.10.2",
            port: 5000,
        },
        tcp_server: {
            ip_address: "0.0.0.0",
            port: 7000,
        },
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("sends the expected workstation calls for all protocol branches", async () => {
        mockedSendRequest.mockResolvedValue(undefined);
        const service = new DeviceConnectionService();

        await service.checkDeviceConnection(
            "ANALYZER_01",
            workstationLink,
            technicalLink
        );

        expect(mockedSendRequest.mock.calls.map(([url]) => url)).toEqual([
            `${workstationLink}/api/configsys/serial/listdevice?check=true`,
            `${workstationLink}/api/SerialPort/open`,
            `${workstationLink}/api/configsys/tcp/listdevice`,
            `${workstationLink}/api/tcp/connect`,
            `${workstationLink}/api/configsys/tcp/listdevice`,
            `${workstationLink}/api/TcpServer/listen?check=true`,
        ]);
        expect(mockedSendRequest).toHaveBeenNthCalledWith(
            1,
            expect.any(String),
            expect.objectContaining({
                portName: "COM1",
                baudRate: 9600,
                DataBits: 8,
                check: true,
                deviceName: "ANALYZER_01",
            }),
            "Cấu hình Serial không hợp lệ"
        );
        expect(mockedSendRequest).toHaveBeenNthCalledWith(
            4,
            expect.any(String),
            { server: "10.10.10.2", port: 5000 },
            "Check: Kết nối đến TCP client không thành công"
        );
        expect(mockedSendRequest).toHaveBeenNthCalledWith(
            6,
            expect.any(String),
            { ports: [7000] },
            "TCP server không khả dụng"
        );
    });

    it("connects, disconnects, and activates each supported protocol", async () => {
        mockedSendRequest.mockResolvedValue(undefined);
        const service = new DeviceConnectionService();

        await service.connectToDevice(workstationLink, technicalLink);
        await service.disconnectDevice(
            workstationLink,
            technicalLink,
            "ANALYZER_02"
        );
        await service.activateDeviceConnection(
            workstationLink,
            technicalLink,
            "ANALYZER_02"
        );

        expect(mockedSendRequest.mock.calls.map(([url]) => url)).toEqual([
            `${workstationLink}/api/SerialPort/open`,
            `${workstationLink}/api/tcp/connect`,
            `${workstationLink}/api/TcpServer/listen?check=false`,
            `${workstationLink}/api/SerialPort/close`,
            `${workstationLink}/api/tcp/disconnect`,
            `${workstationLink}/api/TcpServer/stop`,
            `${workstationLink}/api/configsys/serial/listdevice`,
            `${workstationLink}/api/SerialPort/open`,
            `${workstationLink}/api/configsys/tcp/listdevice`,
            `${workstationLink}/api/tcp/connect`,
            `${workstationLink}/api/configsys/tcp/listdevice`,
            `${workstationLink}/api/TcpServer/listen?check=false`,
        ]);
        expect(mockedSendRequest).toHaveBeenNthCalledWith(
            5,
            expect.any(String),
            {
                server: "10.10.10.2",
                port: 5000,
                deviceName: "ANALYZER_02",
            },
            "Không thể ngắt kết nối đến client TCP"
        );
        expect(mockedSendRequest).toHaveBeenNthCalledWith(
            7,
            expect.any(String),
            expect.objectContaining({
                portName: "COM1",
                DataBits: 8,
                check: false,
                deviceName: "ANALYZER_02",
            }),
            "Cấu hình Serial không hợp lệ"
        );
    });

    it("preserves HttpException failures from workstation requests", async () => {
        mockedSendRequest.mockRejectedValueOnce(
            new BadRequestError("Port is busy")
        );
        const service = new DeviceConnectionService();

        await expect(
            service.connectToDevice(workstationLink, {
                serial: technicalLink.serial,
            })
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "Port is busy",
        });
    });

    it("wraps non-HTTP workstation failures in BadGatewayError messages", async () => {
        mockedSendRequest.mockRejectedValue(new Error("ECONNRESET"));
        const service = new DeviceConnectionService();

        await expect(
            service.checkDeviceConnection("ANALYZER_03", workstationLink, {
                tcp_server: technicalLink.tcp_server,
            })
        ).rejects.toBeInstanceOf(BadGatewayError);

        await expect(
            service.disconnectDevice(
                workstationLink,
                { tcp_client: technicalLink.tcp_client },
                "ANALYZER_03"
            )
        ).rejects.toMatchObject({
            statusCode: 502,
            message: "Timeout khi ngắt kết nối đến workstation",
        });

        await expect(
            service.activateDeviceConnection(
                workstationLink,
                { tcp_client: technicalLink.tcp_client },
                "ANALYZER_03"
            )
        ).rejects.toMatchObject({
            statusCode: 502,
            message: "Timeout khi kích hoạt thiết bị trên workstation",
        });
    });
});
