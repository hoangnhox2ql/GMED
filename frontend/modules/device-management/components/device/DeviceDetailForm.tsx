import React, { useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { TestConnect, TestConnectExistingDevice } from '@/app/api/TestConnectApi';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';
import { DeviceProtocol, DeviceType } from '@/modules/device-management/enums/device.enum';

export type SerialFormData = {
    port: string;
    baud_rate: number;
    parity: number;
    data_bits: number;
    stop_bits: number;
};

export type TcpClientFormData = {
    ip: string;
    port: number
};

export type TcpServerFormData = {
    ip: string;
    port: number
};

export type ConnectionData = SerialFormData | TcpClientFormData | TcpServerFormData;

export interface TestDeviceData {
    _id?: string;
    device_name: string;
    device_code: string;
    device_protocol: DeviceProtocol;
    device_type: DeviceType;
    supplier: string;
    sample_type: string;
    workstation: string;
    status: number;
}

interface DeviceDetailFormProps {
    protocol: DeviceProtocol;
    testDeviceData: TestDeviceData;
    connectionData: ConnectionData | null;
}

interface TestConnectResponse {
    success: boolean;
    message: string;
}

const DeviceDetailForm: React.FC<DeviceDetailFormProps> = ({
    protocol,
    testDeviceData,
    connectionData
}) => {
    const resultRef = useRef<HTMLDivElement>(null);
    const [connectionStatus, setConnectionStatus] = useState<boolean | null>(null);
    const [connectMessage, setConnectMessage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const validateConnectionData = (): boolean => {
        if (!connectionData) {
            showError('Dữ liệu kết nối không hợp lệ', 'Lỗi', { life: 3000 });
            return false;
        }

        if (protocol === DeviceProtocol.TCP_CLIENT || protocol === DeviceProtocol.TCP_SERVER) {
            const tcpData = connectionData as TcpClientFormData;
            if (!tcpData.ip || !tcpData.port) {
                showError('Địa chỉ IP và Port không được để trống', 'Lỗi', { life: 3000 });
                return false;
            }
        } else if (protocol === DeviceProtocol.SERIAL) {
            const serialData = connectionData as SerialFormData;
            if (!serialData.port || !serialData.baud_rate) {
                showError('Port và Baudrate không được để trống', 'Lỗi', { life: 3000 });
                return false;
            }
        }

        return true;
    };

    const handleConnect = async () => {
        if (testDeviceData._id) {
            setIsLoading(true);
            try {
                const response = await TestConnectExistingDevice(testDeviceData._id);
                setConnectionStatus(response.success);
                setConnectMessage(response.message);

                if (response.success) {
                    showSuccess(response.message, 'Thành công', { life: 3000 });
                } else {
                    showError(response.message, 'Lỗi', { life: 3000 });
                }

                resultRef.current?.scrollIntoView({ behavior: 'smooth' });
            } catch (error) {
                setConnectionStatus(false);
                // API-error toast removed: axios interceptor shows the backend message.
            } finally {
                setIsLoading(false);
            }
            return;
        }
        if (!validateConnectionData()) {
            return;
        }

        setIsLoading(true);
        try {
            const dataToTestConnect = {
                device_name: testDeviceData.device_name,
                device_code: testDeviceData.device_code,
                device_protocol: testDeviceData.device_protocol,
                device_type: testDeviceData.device_type,
                supplier: testDeviceData.supplier,
                status: testDeviceData.status,
                technical_link: {
                    [protocol]: protocol === DeviceProtocol.SERIAL
                        ? {
                            port: (connectionData as SerialFormData).port,
                            baud_rate: (connectionData as SerialFormData).baud_rate,
                            parity: (connectionData as SerialFormData).parity,
                            data_bits: (connectionData as SerialFormData).data_bits,
                            stop_bits: (connectionData as SerialFormData).stop_bits
                        }
                        : {
                            ip_address: (connectionData as TcpClientFormData | TcpServerFormData).ip,
                            port: (connectionData as TcpClientFormData | TcpServerFormData).port
                        }
                },
                sample_type: testDeviceData.sample_type,
                workstation: testDeviceData.workstation
            };
            console.log("dataToTestConnect: ", dataToTestConnect);

            const response = await TestConnect(dataToTestConnect) as TestConnectResponse;

            setConnectionStatus(response.success);
            setConnectMessage(response.message);

            if (response.success) {
                showSuccess(response.message, 'Thành công', { life: 3000 });
            } else {
                showError(response.message, 'Lỗi', { life: 3000 });
            }

            resultRef.current?.scrollIntoView({ behavior: 'smooth' });
        } catch (error) {
            setConnectionStatus(false);
            // API-error toast removed: axios interceptor shows the backend message.
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0px', padding: '0px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '0px', marginBottom: '15px' }}>
                <Button
                    onClick={handleConnect}
                    loading={isLoading}
                    disabled={isLoading}
                >
                    Kiểm tra kết nối
                </Button>
            </div>
            <div
                ref={resultRef}
                style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    border: '1px solid #ddd',
                    padding: '10px'
                }}
            >
                <h3 style={{ width: '95%', backgroundColor: '#A2D2F8', padding: '10px' }}>
                    Kết quả kiểm tra kết nối
                </h3>
                <textarea
                    readOnly
                    value={connectMessage || ''}
                    placeholder="Kết quả kiểm tra kết nối sẽ hiển thị ở đây"
                    style={{
                        width: '95%',
                        height: '50px',
                        borderRadius: '8px',
                        padding: '10px',
                        border: '1px solid #ddd',
                        borderColor: connectionStatus === false ? 'red' : 'green',
                        resize: 'none',
                        color: connectionStatus === false ? 'red' : 'green'
                    }}
                />
            </div>
        </div>
    );
};

export default DeviceDetailForm;