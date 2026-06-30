import React from 'react';
import { InputText } from "primereact/inputtext";
import { Checkbox } from "primereact/checkbox";
import { DeviceProtocol } from '@/modules/device-management/enums/device.enum';
import { ConnectionFormProps } from '../../types/device.types';
import { DEVICE_FORM_LABELS, DEVICE_FORM_PLACEHOLDERS } from '../../constants/device.constant';
import { shouldShowIPPortFields } from '../../utils/device.utils';

const ConnectionConfigForm: React.FC<ConnectionFormProps> = ({
    connectionType,
    deviceData,
    onTechnicalLinkChange,
    validationErrors,
    submitted
}) => {
    const showIPPortFields = shouldShowIPPortFields(connectionType);

    return (
        <div className="card flex-1" style={{ border: 'none', padding: '0px' }}>
            <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: '600', color: 'black' }}>
                <span>Cấu Hình Thông Số Kết Nối</span>
            </div>
            <div className="flex flex-column gap-3 p-3">
                {/* TCP Fields (Client/Server) */}
                {showIPPortFields && (
                    <>
                        <div className="field">
                            <label className="mb-2 font-medium block">
                                {DEVICE_FORM_LABELS.IP_ADDRESS} <span style={{ color: 'red' }}>*</span>
                            </label>
                            <InputText
                                className={`w-full ${submitted && validationErrors['technical_link.tcp_client.ip_address'] ? 'p-invalid' : ''}`}
                                value={(deviceData?.technical_link?.[connectionType] as any)?.ip_address || ''}
                                onChange={(e) => onTechnicalLinkChange(connectionType, 'ip_address', e.target.value)}
                                placeholder={DEVICE_FORM_PLACEHOLDERS.IP_ADDRESS}
                            />
                            {submitted && validationErrors['technical_link.tcp_client.ip_address'] &&
                                <small className="p-error">{validationErrors['technical_link.tcp_client.ip_address']}</small>
                            }
                        </div>
                        <div className="field">
                            <label className="mb-2 font-medium block">
                                {DEVICE_FORM_LABELS.PORT} <span style={{ color: 'red' }}>*</span>
                            </label>
                            <InputText
                                className={`w-full ${submitted && validationErrors['technical_link.tcp_client.port'] ? 'p-invalid' : ''}`}
                                value={(deviceData?.technical_link?.[connectionType] as any)?.port || ''}
                                onChange={(e) => onTechnicalLinkChange(connectionType, 'port', e.target.value)}
                                placeholder={DEVICE_FORM_PLACEHOLDERS.PORT}
                            />
                            {submitted && validationErrors['technical_link.tcp_client.port'] &&
                                <small className="p-error">{validationErrors['technical_link.tcp_client.port']}</small>
                            }
                        </div>
                    </>
                )}

                {/* Serial Fields */}
                {connectionType === DeviceProtocol.SERIAL && (
                    <>
                        <div className="field">
                            <label className="mb-2 font-medium block">
                                {DEVICE_FORM_LABELS.BAUD_RATE} <span style={{ color: 'red' }}>*</span>
                            </label>
                            <InputText
                                className={`w-full ${submitted && validationErrors['technical_link.serial.baud_rate'] ? 'p-invalid' : ''}`}
                                value={deviceData?.technical_link?.serial?.baud_rate || ''}
                                onChange={(e) => onTechnicalLinkChange('serial', 'baud_rate', e.target.value)}
                                placeholder={DEVICE_FORM_PLACEHOLDERS.BAUD_RATE}
                            />
                            {submitted && validationErrors['technical_link.serial.baud_rate'] &&
                                <small className="p-error">{validationErrors['technical_link.serial.baud_rate']}</small>
                            }
                        </div>
                        <div className="field">
                            <label className="mb-2 font-medium block">
                                {DEVICE_FORM_LABELS.PORT} <span style={{ color: 'red' }}>*</span>
                            </label>
                            <InputText
                                className={`w-full ${submitted && validationErrors['technical_link.serial.port'] ? 'p-invalid' : ''}`}
                                value={deviceData?.technical_link?.serial?.port || ''}
                                onChange={(e) => onTechnicalLinkChange('serial', 'port', e.target.value)}
                                placeholder={DEVICE_FORM_PLACEHOLDERS.PORT}
                            />
                            {submitted && validationErrors['technical_link.serial.port'] &&
                                <small className="p-error">{validationErrors['technical_link.serial.port']}</small>
                            }
                        </div>
                        <div className="field">
                            <label className="mb-2 font-medium block">
                                {DEVICE_FORM_LABELS.PARITY} <span style={{ color: 'red' }}>*</span>
                            </label>
                            <InputText
                                className={`w-full ${submitted && validationErrors['technical_link.serial.parity'] ? 'p-invalid' : ''}`}
                                value={deviceData?.technical_link?.serial?.parity || ''}
                                onChange={(e) => onTechnicalLinkChange('serial', 'parity', e.target.value)}
                                placeholder={DEVICE_FORM_PLACEHOLDERS.PARITY}
                            />
                            {submitted && validationErrors['technical_link.serial.parity'] &&
                                <small className="p-error">{validationErrors['technical_link.serial.parity']}</small>
                            }
                        </div>
                        <div className="field">
                            <label className="mb-2 font-medium block">
                                {DEVICE_FORM_LABELS.DATA_BITS} <span style={{ color: 'red' }}>*</span>
                            </label>
                            <InputText
                                className={`w-full ${submitted && validationErrors['technical_link.serial.data_bits'] ? 'p-invalid' : ''}`}
                                value={deviceData?.technical_link?.serial?.data_bits || ''}
                                onChange={(e) => onTechnicalLinkChange('serial', 'data_bits', e.target.value)}
                                placeholder={DEVICE_FORM_PLACEHOLDERS.DATA_BITS}
                            />
                            {submitted && validationErrors['technical_link.serial.data_bits'] &&
                                <small className="p-error">{validationErrors['technical_link.serial.data_bits']}</small>
                            }
                        </div>
                        <div className="field">
                            <label className="mb-2 font-medium block">
                                {DEVICE_FORM_LABELS.STOP_BITS} <span style={{ color: 'red' }}>*</span>
                            </label>
                            <InputText
                                className={`w-full ${submitted && validationErrors['technical_link.serial.stop_bits'] ? 'p-invalid' : ''}`}
                                value={deviceData?.technical_link?.serial?.stop_bits || ''}
                                onChange={(e) => onTechnicalLinkChange('serial', 'stop_bits', e.target.value)}
                                placeholder={DEVICE_FORM_PLACEHOLDERS.STOP_BITS}
                            />
                            {submitted && validationErrors['technical_link.serial.stop_bits'] &&
                                <small className="p-error">{validationErrors['technical_link.serial.stop_bits']}</small>
                            }
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default ConnectionConfigForm; 