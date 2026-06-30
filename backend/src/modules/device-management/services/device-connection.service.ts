import BadGatewayError from "../../../errors/bad-gateway.error";
import HttpException from "../../../errors/http-exception.error";

import { sendRequest } from "../../../utils/send-request";
import { ITechnicalLink } from "../interfaces/device.interface";

export class DeviceConnectionService {
    async checkDeviceConnection(
        deviceCode: string,
        workstationLink: string,
        technicalLink: ITechnicalLink
    ) {
        const { serial, tcp_client, tcp_server } = technicalLink;

        try {
            // Kiểm tra kết nối Serial
            if (serial) {
                await this.checkSerialConnection(deviceCode, workstationLink, serial);
            }

            // Kiểm tra kết nối TCP Client
            if (tcp_client) {
                await this.checkTcpClientConnection(deviceCode, workstationLink, tcp_client);
            }

            // Kiểm tra kết nối TCP Server
            if (tcp_server) {
                await this.checkTcpServerConnection(deviceCode, workstationLink, tcp_server);
            }
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new BadGatewayError("Timeout khi kết nối đến workstation");
        }
    }

    async connectToDevice(
        workstationLink: string,
        technicalLink: ITechnicalLink
    ) {
        const { serial, tcp_client, tcp_server } = technicalLink;

        try {
            if (serial) {
                await this.connectSerial(workstationLink, serial);
            }

            if (tcp_client) {
                await this.connectTcpClient(workstationLink, tcp_client);
            }

            if (tcp_server) {
                await this.connectTcpServer(workstationLink, tcp_server);
            }
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new BadGatewayError("Timeout khi kết nối đến workstation");
        }
    }

    async disconnectDevice(
        workstationLink: string,
        technicalLink: ITechnicalLink,
        deviceCode: string
    ) {
        const { serial, tcp_client, tcp_server } = technicalLink;

        try {
            if (serial) {
                await this.disconnectSerial(workstationLink, serial);
            }

            if (tcp_client) {
                await this.disconnectTcpClient(workstationLink, tcp_client, deviceCode);
            }

            if (tcp_server) {
                await this.disconnectTcpServer(workstationLink);
            }
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new BadGatewayError("Timeout khi ngắt kết nối đến workstation");
        }
    }

    async activateDeviceConnection(
        workstationLink: string,
        technicalLink: ITechnicalLink,
        deviceCode: string
    ) {
        const { serial, tcp_client, tcp_server } = technicalLink;

        try {
            if (serial) {
                await this.activateSerialConnection(workstationLink, serial, deviceCode);
            }

            if (tcp_client) {
                await this.activateTcpClientConnection(workstationLink, tcp_client, deviceCode);
            }

            if (tcp_server) {
                await this.activateTcpServerConnection(workstationLink, tcp_server, deviceCode);
            }
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new BadGatewayError("Timeout khi kích hoạt thiết bị trên workstation");
        }
    }

    // Private methods for Serial connections
    private async checkSerialConnection(
        deviceCode: string,
        workstationLink: string,
        serial: any
    ) {
        const serialConfig = {
            portName: serial.port,
            baudRate: serial.baud_rate,
            parity: serial.parity,
            DataBits: serial.data_bits,
            stopBits: serial.stop_bits,
            deviceName: deviceCode,
            check: true,
        };

        await sendRequest(
            `${workstationLink}/api/configsys/serial/listdevice?check=true`,
            serialConfig,
            "Cấu hình Serial không hợp lệ"
        );

        await sendRequest(
            `${workstationLink}/api/SerialPort/open`,
            { portName: serial.port },
            "Cổng Serial không khả dụng. Có thể đang được sử dụng bởi thiết bị khác"
        );
    }

    private async connectSerial(workstationLink: string, serial: any) {
        await sendRequest(
            `${workstationLink}/api/SerialPort/open`,
            { portName: serial.port },
            "Cổng Serial không khả dụng. Có thể đang được sử dụng bởi thiết bị khác"
        );
    }

    private async disconnectSerial(workstationLink: string, serial: any) {
        await sendRequest(
            `${workstationLink}/api/SerialPort/close`,
            { portName: serial.port },
            "Không thể đóng cổng Serial"
        );
    }

    private async activateSerialConnection(
        workstationLink: string,
        serial: any,
        deviceCode: string
    ) {
        const serialConfig = {
            portName: serial.port,
            baudRate: serial.baud_rate,
            parity: serial.parity,
            DataBits: serial.data_bits,
            stopBits: serial.stop_bits,
            deviceName: deviceCode,
            check: false,
        };

        await sendRequest(
            `${workstationLink}/api/configsys/serial/listdevice`,
            serialConfig,
            "Cấu hình Serial không hợp lệ"
        );

        await sendRequest(
            `${workstationLink}/api/SerialPort/open`,
            { portName: serial.port },
            "Không thể mở cổng Serial"
        );
    }

    // Private methods for TCP Client connections
    private async checkTcpClientConnection(
        deviceCode: string,
        workstationLink: string,
        tcp_client: any
    ) {
        const tcpConfig = {
            ip: tcp_client.ip_address,
            deviceName: deviceCode,
            check: true,
        };

        await sendRequest(
            `${workstationLink}/api/configsys/tcp/listdevice`,
            tcpConfig,
            "Check: Cấu hình TCP client không hợp lệ"
        );

        await sendRequest(
            `${workstationLink}/api/tcp/connect`,
            {
                server: tcp_client.ip_address,
                port: tcp_client.port,
            },
            "Check: Kết nối đến TCP client không thành công"
        );
    }

    private async connectTcpClient(workstationLink: string, tcp_client: any) {
        await sendRequest(
            `${workstationLink}/api/tcp/connect`,
            {
                server: tcp_client.ip_address,
                port: tcp_client.port,
            },
            "Connect: Kết nối đến client TCP không thành công"
        );
    }

    private async disconnectTcpClient(
        workstationLink: string,
        tcp_client: any,
        deviceCode: string
    ) {
        const tcp_disconnect = {
            server: tcp_client.ip_address,
            port: tcp_client.port,
            deviceName: deviceCode,
        };

        await sendRequest(
            `${workstationLink}/api/tcp/disconnect`,
            tcp_disconnect,
            "Không thể ngắt kết nối đến client TCP"
        );
    }

    private async activateTcpClientConnection(
        workstationLink: string,
        tcp_client: any,
        deviceCode: string
    ) {
        const tcpConfig = {
            ip: tcp_client.ip_address,
            deviceName: deviceCode,
            check: false,
        };

        await sendRequest(
            `${workstationLink}/api/configsys/tcp/listdevice`,
            tcpConfig,
            "Không thể kích hoạt thiết bị trên workstation (tcp client)"
        );

        await sendRequest(
            `${workstationLink}/api/tcp/connect`,
            {
                server: tcp_client.ip_address,
                port: tcp_client.port,
            },
            "Kết nối TCP client thất bại"
        );
    }

    // Private methods for TCP Server connections
    private async checkTcpServerConnection(
        deviceCode: string,
        workstationLink: string,
        tcp_server: any
    ) {
        const tcpConfig = {
            ip: tcp_server.ip_address,
            deviceName: deviceCode,
            check: true,
        };

        await sendRequest(
            `${workstationLink}/api/configsys/tcp/listdevice`,
            tcpConfig,
            "Cấu hình TCP không hợp lệ"
        );

        await sendRequest(
            `${workstationLink}/api/TcpServer/listen?check=true`,
            { ports: [tcp_server.port] },
            "TCP server không khả dụng"
        );
    }

    private async connectTcpServer(workstationLink: string, tcp_server: any) {
        await sendRequest(
            `${workstationLink}/api/TcpServer/listen?check=false`,
            { ports: [tcp_server.port] },
            "TCP server không khả dụng"
        );
    }

    private async disconnectTcpServer(workstationLink: string) {
        await sendRequest(
            `${workstationLink}/api/TcpServer/stop`,
            {},
            "Không thể ngắt kết nối đến server TCP"
        );
    }

    private async activateTcpServerConnection(
        workstationLink: string,
        tcp_server: any,
        deviceCode: string
    ) {
        const tcpConfig = {
            ip: tcp_server.ip_address,
            deviceName: deviceCode,
            check: false,
        };

        await sendRequest(
            `${workstationLink}/api/configsys/tcp/listdevice`,
            tcpConfig,
            "Không thể kích hoạt thiết bị trên workstation (tcp client)"
        );

        await sendRequest(
            `${workstationLink}/api/TcpServer/listen?check=false`,
            { ports: [tcp_server.port] },
            "TCP server không khả dụng"
        );
    }
}
