import React, { memo, useRef, useState } from 'react';
import { InputText } from 'primereact/inputtext';
import { DeviceProtocol, DeviceStatus, DeviceType } from '@/modules/device-management/enums/device.enum';
import { CONNECTION_TYPE_OPTIONS, DEVICE_FORM_LABELS, DATABIT_OPTIONS, PARITY_OPTIONS, STOPBIT_OPTIONS } from '@/modules/device-management/constants/device.constant';
import { ConfirmDeviceStepProps } from '@/modules/device-management/interfaces/device-form.interfaces';
import GenericButton from '@/layout/components/GenericButton';
import { TestConnect } from '@/app/api/TestConnectApi';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';

type Props = ConfirmDeviceStepProps;

const ConfirmDeviceForm: React.FC<Props> = ({ formData, connectionType, technicalLink, workstations, sampleTypes, onTestSuccess }) => {
    // Local UI state for connection test (ported from older flow)
    const resultRef = useRef<HTMLDivElement>(null);
    const [connectionStatus, setConnectionStatus] = useState<boolean | null>(null);
    const [connectMessage, setConnectMessage] = useState<string>('');
    const [isTesting, setIsTesting] = useState<boolean>(false);

    const wsName = workstations.find((w) => w.value === formData.workstation)?.label || '';
    const stName = sampleTypes.find((s) => s.value === formData.sample_type)?.label || '';
    const protocolLabel = CONNECTION_TYPE_OPTIONS.find((o) => o.value === connectionType)?.label || connectionType;

    // Helpers to display friendly labels instead of raw numeric codes
    const findLabel = (options: { label: string; value: string }[], value?: string | number) => {
        if (value === undefined || value === null || value === '') return '-';
        const val = String(value);
        return options.find((o) => String(o.value) === val)?.label ?? val;
    };

    // Build a minimal payload for test-connection API (compatible with existing API)
    const buildTestConnectPayload = () => {
        const common = {
            device_name: formData.device_name,
            device_code: formData.device_code,
            device_protocol: connectionType,
            device_type: DeviceType.LABO,
            supplier: formData.supplier,
            status: DeviceStatus.INACTIVE,
            sample_type: formData.sample_type,
            workstation: formData.workstation
        };
        if (connectionType === DeviceProtocol.TCP_CLIENT) {
            const d = technicalLink.tcp_client || {};
            return {
                ...common,
                technical_link: {
                    tcp_client: {
                        ip_address: d.ip_address || '',
                        port: d.port ? Number(d.port) : 0
                    }
                }
            };
        }
        if (connectionType === DeviceProtocol.TCP_SERVER) {
            const d = technicalLink.tcp_server || {};
            return {
                ...common,
                technical_link: {
                    tcp_server: {
                        // Some backends require only port for server mode; include ip if provided
                        port: d.port ? Number(d.port) : 0,
                        ...(d.ip_address ? { ip_address: d.ip_address } : {})
                    }
                }
            };
        }
        const d = technicalLink.serial || {};
        return {
            ...common,
            technical_link: {
                serial: {
                    port: d.port || '',
                    baud_rate: d.baud_rate ? Number(d.baud_rate) : 0,
                    parity: d.parity ? Number(d.parity) : 0,
                    data_bits: d.data_bits ? Number(d.data_bits) : 0,
                    stop_bits: d.stop_bits ? Number(d.stop_bits) : 0
                }
            }
        };
    };

    const handleTestConnect = async () => {
        setIsTesting(true);
        try {
            const payload = buildTestConnectPayload();
            // Optional: persist latest confirm data for parity with old flow
            if (typeof window !== 'undefined') {
                const deviceInfo = {
                    device_code: formData.device_code,
                    device_name: formData.device_name,
                    supplier: formData.supplier,
                    device_protocol: connectionType,
                    technical_link: technicalLink,
                    sample_type: formData.sample_type,
                    workstation: formData.workstation
                };
                localStorage.setItem('DeviceInfo', JSON.stringify(deviceInfo));
            }

            const response: any = await TestConnect(payload as any);
            const success = !!response?.success;
            setConnectionStatus(success);
            setConnectMessage(response?.message || (success ? 'Kết nối thành công' : 'Kết nối thất bại'));
            if (success) {
                showSuccess(response?.message || '', 'Thành công', { life: 3000 });
            } else {
                showError(response?.message || '', 'Lỗi', { life: 3000 });
            }
            resultRef.current?.scrollIntoView({ behavior: 'smooth' });
            if (success && typeof onTestSuccess === 'function') {
                onTestSuccess(response);
            }
        } catch (e) {
            setConnectionStatus(false);
            setConnectMessage('Có lỗi xảy ra khi kiểm tra kết nối');
            showError('Có lỗi xảy ra khi kiểm tra kết nối', 'Lỗi', { life: 3000 });
        } finally {
            setIsTesting(false);
        }
    };

    const renderConnectionDetail = () => {
        if (connectionType === DeviceProtocol.TCP_CLIENT) {
            const d = technicalLink.tcp_client || {};
            return (
                <>
                    <div className="field">
                        <label className="mb-2 font-medium block">IP</label>
                        <InputText className="w-full" value={d.ip_address || '-'} disabled />
                    </div>
                    <div className="field">
                        <label className="mb-2 font-medium block">Port</label>
                        <InputText className="w-full" value={d.port || '-'} disabled />
                    </div>
                </>
            );
        }
        if (connectionType === DeviceProtocol.TCP_SERVER) {
            const d = technicalLink.tcp_server || {};
            return (
                <>
                    <div className="field">
                        <label className="mb-2 font-medium block">IP</label>
                        <InputText className="w-full" value={d.ip_address || '-'} disabled />
                    </div>
                    <div className="field">
                        <label className="mb-2 font-medium block">Port</label>
                        <InputText className="w-full" value={d.port || '-'} disabled />
                    </div>
                </>
            );
        }
        const d = technicalLink.serial || {};
        return (
            <>
                <div className="col-6">
                    <label className="mb-2 font-medium block">Port</label>
                    <InputText className="w-full" value={d.port || '-'} disabled />
                </div>
                <div className="col-6">
                    <label className="mb-2 font-medium block">Baudrate</label>
                    <InputText className="w-full" value={d.baud_rate || '-'} disabled />
                </div>
                <div className="col-4">
                    <label className="mb-2 font-medium block">Parity</label>
                    <InputText className="w-full" value={findLabel(PARITY_OPTIONS, d.parity)} disabled />
                </div>
                <div className="col-4">
                    <label className="mb-2 font-medium block">Databits</label>
                    <InputText className="w-full" value={findLabel(DATABIT_OPTIONS, d.data_bits)} disabled />
                </div>
                <div className="col-4">
                    <label className="mb-2 font-medium block">Stopbits</label>
                    <InputText className="w-full" value={findLabel(STOPBIT_OPTIONS, d.stop_bits)} disabled />
                </div>
            </>
        );
    };

    return (
        <div className="card" style={{ border: 'none', padding: 0 }}>
            <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: '600', color: 'black' }}>
                <span>Xác Nhận Thông Tin</span>
            </div>
            <div className="grid m-0">
                <div className="col-6">
                    <div className="card">
                        <h4 className="mb-2 font-medium block">Thông tin thiết bị</h4>
                        <div className="grid p-2" style={{ background: '#f8f9fa', borderRadius: 4 }}>
                            <div className="col-6">
                                <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.DEVICE_CODE}</label>
                                <InputText className="w-full" value={formData.device_code || '-'} disabled />
                            </div>
                            <div className="col-6">
                                <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.DEVICE_NAME}</label>
                                <InputText className="w-full" value={formData.device_name || '-'} disabled />
                            </div>
                            <div className="col-6">
                                <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.SUPPLIER}</label>
                                <InputText className="w-full" value={formData.supplier || '-'} disabled />
                            </div>
                            <div className="col-6">
                                <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.SAMPLE_TYPE}</label>
                                <InputText className="w-full" value={stName || '-'} disabled />
                            </div>
                            <div className="col-6">
                                <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.WORKSTATION}</label>
                                <InputText className="w-full" value={wsName || '-'} disabled />
                            </div>
                            <div className="col-6">
                                <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.CONNECTION_TYPE}</label>
                                <InputText className="w-full" value={protocolLabel as string} disabled />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-6">
                    <div className="card">
                        <h4 className="mb-2 font-medium block">Thông số kết nối</h4>
                        <div className="grid p-2" style={{ background: '#f8f9fa', borderRadius: 4 }}>
                            {renderConnectionDetail()}
                        </div>
                    </div>
                </div>
                <div className="col-12">
                    <div className="card">
                        <div className="flex flex-column align-items-center mt-3">
                            <GenericButton className="p-button-sm p-button-outlined" onClick={handleTestConnect} label={isTesting ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'} disabled={isTesting} />
                        </div>
                        <div ref={resultRef} className="mt-2" style={{ border: '1px solid #ddd', borderRadius: 8, padding: 10 }}>
                            <h4 style={{ margin: 0, marginBottom: 8, backgroundColor: '#A2D2F8', padding: 8, borderRadius: 6 }}>Kết quả kiểm tra kết nối</h4>
                            <textarea
                                readOnly
                                value={connectMessage}
                                placeholder="Kết quả kiểm tra kết nối sẽ hiển thị ở đây"
                                style={{
                                    width: '100%',
                                    minHeight: 60,
                                    borderRadius: 8,
                                    padding: 10,
                                    border: '1px solid #ddd',
                                    borderColor: connectionStatus === false ? 'red' : 'green',
                                    resize: 'none',
                                    color: connectionStatus === false ? 'red' : 'green'
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default memo(ConfirmDeviceForm);
