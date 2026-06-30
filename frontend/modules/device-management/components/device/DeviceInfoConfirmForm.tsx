import React, { useRef, useState } from 'react';

// API services
import RBAC from '@/app/api/RBAC';
import { TestConnect } from '@/app/api/TestConnectApi';
import { DeviceStatus } from '@/modules/device-management/enums/device.enum';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';

// PrimeReact components
import GenericButton from '@/layout/components/GenericButton';

export type SerialFormData = {
    port: string;
    baud_rate: number;
    parity: number;
    data_bits: number;
    stop_bits: number;
};

export type TcpClientFormData = {
    ip: string;
    port: number;
};

export type TcpServerFormData = {
    ip: string;
    port: number;
};

type Props = {
    protocol: string;
    testDeviceData: {
        device_name: string;
        device_code: string;
        device_protocol: string;
        device_protocol_name: string;
        supplier: string;
        sample_type_code: string;
        sample_type_name: string;
        sample_type: string;
        workstation: string;
        workstation_name: string;
    };
    connectionData: SerialFormData | TcpClientFormData | TcpServerFormData | null;
};

const DeviceInfoConfirmForm = ({ protocol, testDeviceData, connectionData }: Props) => {
    const resultRef = useRef<HTMLDivElement>(null);

    const [connectionStatus, setConnectionStatus] = useState<boolean | null>(null);
    const [connectMessage, setConnectMessage] = useState<string | null>(null);
    const [deviceStatus, setDeviceStatus] = useState<boolean | null>(false);
    const [isLoading, setIsLoading] = useState(false);

    const dataToSubmit = {
        device_code: testDeviceData.device_code,
        device_protocol: testDeviceData.device_protocol,
        device_name: testDeviceData.device_name,
        device_type: 'Labo',
        supplier: testDeviceData.supplier,
        technical_link:
            protocol === 'tcp_client'
                ? {
                    tcp_client: {
                        ip_address: (connectionData as TcpClientFormData)?.ip || '',
                        port: Number((connectionData as TcpClientFormData)?.port) || 0
                    }
                }
                : protocol === 'tcp_server'
                    ? {
                        tcp_server: {
                            ip_address: (connectionData as TcpClientFormData)?.ip || '',
                            port: Number((connectionData as TcpServerFormData)?.port) || 0
                        }
                    }
                    : {
                        serial: {
                            port: (connectionData as SerialFormData)?.port || '',
                            baud_rate: Number((connectionData as SerialFormData)?.baud_rate) || 0,
                            parity: Number((connectionData as SerialFormData)?.parity) || 0,
                            data_bits: Number((connectionData as SerialFormData)?.data_bits) || 0,
                            stop_bits: Number((connectionData as SerialFormData)?.stop_bits) || 0
                        }
                    },
        sample_type: testDeviceData.sample_type,
        workstation: testDeviceData.workstation
    };

    localStorage.setItem('DeviceInfo', JSON.stringify(dataToSubmit));

    const handleConnect = async () => {
        if (!connectionData) {
            showError('Không có dữ liệu kết nối', 'Lỗi', { life: 3000 });
            return;
        }

        setIsLoading(true);
        try {
            const dataToTestConnect = {
                device_name: testDeviceData.device_name,
                device_code: testDeviceData.device_code,
                device_protocol: testDeviceData.device_protocol,
                device_type: 'Labo',
                supplier: testDeviceData.supplier,
                status: (connectionData as any).status ? DeviceStatus.ACTIVE : DeviceStatus.INACTIVE,
                technical_link:
                    protocol === 'tcp_client'
                        ? {
                            tcp_client: {
                                ip_address: (connectionData as TcpClientFormData)?.ip || '',
                                port: Number((connectionData as TcpClientFormData)?.port) || 0
                            }
                        }
                        : protocol === 'tcp_server'
                            ? {
                                tcp_server: {
                                    ip_address: (connectionData as TcpServerFormData)?.ip || '',
                                    port: Number((connectionData as TcpServerFormData)?.port) || 0
                                }
                            }
                            : {
                                serial: {
                                    port: (connectionData as SerialFormData)?.port || '',
                                    baud_rate: Number((connectionData as SerialFormData)?.baud_rate) || 0,
                                    parity: Number((connectionData as SerialFormData)?.parity) || 0,
                                    data_bits: Number((connectionData as SerialFormData)?.data_bits) || 0,
                                    stop_bits: Number((connectionData as SerialFormData)?.stop_bits) || 0
                                }
                            },
                sample_type: testDeviceData.sample_type,
                workstation: testDeviceData.workstation
            };

            const response = await TestConnect(dataToTestConnect);
            
            if (response.success) {
                setConnectionStatus(true);
                setDeviceStatus(true);
                showSuccess(response.message, 'Thành công', { life: 3000 });
            } else {
                setConnectionStatus(false);
                showError(response.message || 'Kết nối thất bại', 'Lỗi', { life: 3000 });
            }
            setConnectMessage(response.message);
            resultRef.current?.scrollIntoView({ behavior: 'smooth' });
        } catch (error) {
            console.error('Lỗi khi kiểm tra kết nối:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const renderConnectionDetails = () => {
        if (!connectionData) {
            return <p>Không có dữ liệu cấu hình.</p>;
        }

        const commonDetails = (
            <li>
                <strong>Trạng thái:</strong> {deviceStatus ? 'Đã kết nối' : 'Chưa kết nối'}
            </li>
        );

        switch (protocol) {
            case 'serial':
                const serialData = connectionData as SerialFormData;
                return (
                    <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <li><strong>Port:</strong> {serialData.port}</li>
                        <li><strong>Baudrate:</strong> {serialData.baud_rate}</li>
                        <li><strong>Parity:</strong> {serialData.parity}</li>
                        <li><strong>Databits:</strong> {serialData.data_bits}</li>
                        <li><strong>Stopbits:</strong> {serialData.stop_bits}</li>
                        {commonDetails}
                    </ul>
                );
            case 'tcp_client':
            case 'tcp_server':
                const tcpData = connectionData as TcpClientFormData | TcpServerFormData;
                return (
                    <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <li><strong>IP:</strong> {tcpData.ip}</li>
                        <li><strong>Port:</strong> {tcpData.port}</li>
                        {commonDetails}
                    </ul>
                );
            default:
                return <p>Không có dữ liệu cấu hình.</p>;
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '20px' }}>
            <div style={{ display: 'flex', gap: '20px' }}>
                <div style={{ flex: 1, border: '1px solid #ddd', padding: '15px', borderRadius: '8px' }}>
                    <h3 style={{ backgroundColor: '#A2D2F8', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', padding: '10px' }}>Thông tin thiết bị xét nghiệm</h3>
                    {testDeviceData ? (
                        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <li><strong>Mã thiết bị:</strong> {testDeviceData.device_code}</li>
                            <li><strong>Tên thiết bị:</strong> {testDeviceData.device_name}</li>
                            <li><strong>Hãng SX:</strong> {testDeviceData.supplier}</li>
                            <li><strong>Mẫu xét nghiệm:</strong> {testDeviceData.sample_type_name}</li>
                            <li><strong>Loại kết nối:</strong> {testDeviceData.device_protocol_name}</li>
                            <li><strong>Trạm xét nghiệm:</strong> {testDeviceData.workstation_name}</li>
                        </ul>
                    ) : (
                        <p>Không có dữ liệu thiết bị.</p>
                    )}
                </div>

                <div style={{ flex: 1, border: '1px solid #ddd', padding: '15px', borderRadius: '8px' }}>
                    <h3 style={{ backgroundColor: '#A2D2F8', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', padding: '10px' }}>Cấu hình thông số kết nối</h3>
                    {renderConnectionDetails()}
                </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '20px' }}>
                <GenericButton 
                    className="p-button-sm p-button-outlined" 
                    onClick={handleConnect} 
                    label='Kiểm tra kết nối'
                    disabled={isLoading}
                />
            </div>
            <div ref={resultRef} style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid #ddd', padding: '10px' }}>
                <h3 style={{ width: '95%', backgroundColor: '#A2D2F8', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', padding: '10px' }}>Kết quả kiểm tra kết nối</h3>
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

export default DeviceInfoConfirmForm;
