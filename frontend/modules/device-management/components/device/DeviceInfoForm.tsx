import React from 'react';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { DeviceInfoFormProps } from '../../types/device.types';
import { CONNECTION_TYPE_OPTIONS, DEVICE_FORM_LABELS, DEVICE_FORM_PLACEHOLDERS } from '../../constants/device.constant';

const DeviceInfoForm: React.FC<DeviceInfoFormProps> = ({
    deviceData,
    onInputChange,
    workstations,
    selectedWorkstation,
    setSelectedWorkstation,
    sampleTypes,
    selectedSampleType,
    setSelectedSampleType,
    connectionType,
    setConnectionType,
    validationErrors,
    submitted,
    loading
}) => {
    return (
        <div className="card flex-1" style={{ border: 'none', padding: '0px', borderRadius: '8px' }}>
            {/* Header */}
            <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: '600', color: 'black' }}>
                <span>Thông Tin Thiết Bị</span>
            </div>

            {/* Body */}
            <div className="flex flex-column gap-3 p-3">
                {/* Device Code (read-only) */}
                <div className="field">
                    <label className="mb-2 font-medium block">
                        {DEVICE_FORM_LABELS.DEVICE_CODE} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <InputText
                        className={`w-full ${submitted && validationErrors.device_code ? 'p-invalid' : ''}`}
                        value={deviceData?.device_code || ''}
                        onChange={(e) => onInputChange('device_code', e.target.value)}
                        disabled
                        placeholder={DEVICE_FORM_PLACEHOLDERS.DEVICE_CODE}
                        title="Mã thiết bị không thể chỉnh sửa"
                    />
                    {submitted && validationErrors.device_code && <small className="p-error">{validationErrors.device_code}</small>}
                </div>

                {/* Device Name */}
                <div className="field">
                    <label className="mb-2 font-medium block">
                        {DEVICE_FORM_LABELS.DEVICE_NAME} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <InputText
                        className={`w-full ${submitted && validationErrors.device_name ? 'p-invalid' : ''}`}
                        value={deviceData?.device_name || ''}
                        onChange={(e) => onInputChange('device_name', e.target.value)}
                        placeholder={DEVICE_FORM_PLACEHOLDERS.DEVICE_NAME}
                    />
                    {submitted && validationErrors.device_name && <small className="p-error">{validationErrors.device_name}</small>}
                </div>

                {/* Supplier (optional) */}
                <div className="field">
                    <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.SUPPLIER}</label>
                    <InputText
                        className={`w-full ${submitted && validationErrors.supplier ? 'p-invalid' : ''}`}
                        value={deviceData?.supplier || ''}
                        onChange={(e) => onInputChange('supplier', e.target.value)}
                        placeholder={DEVICE_FORM_PLACEHOLDERS.SUPPLIER}
                    />
                    {submitted && validationErrors.supplier && <small className="p-error">{validationErrors.supplier}</small>}
                </div>

                {/* Sample Type */}
                <div className="field">
                    <label className="mb-2 font-medium block">
                        {DEVICE_FORM_LABELS.SAMPLE_TYPE} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <Dropdown
                        className={`w-full ${submitted && validationErrors.sample_type ? 'p-invalid' : ''}`}
                        value={selectedSampleType}
                        options={sampleTypes}
                        optionLabel="label"
                        optionValue="value"
                        onChange={(e) => setSelectedSampleType(e.value)}
                        placeholder={loading ? 'Đang tải...' : DEVICE_FORM_PLACEHOLDERS.SAMPLE_TYPE}
                        disabled={loading}
                        showClear
                    />
                    {submitted && validationErrors.sample_type && <small className="p-error">{validationErrors.sample_type}</small>}
                </div>

                {/* Workstation */}
                <div className="field">
                    <label className="mb-2 font-medium block">
                        {DEVICE_FORM_LABELS.WORKSTATION} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <Dropdown
                        className={`w-full ${submitted && validationErrors.workstation ? 'p-invalid' : ''}`}
                        value={selectedWorkstation}
                        options={workstations}
                        optionLabel="label"
                        optionValue="value"
                        onChange={(e) => setSelectedWorkstation(e.value)}
                        placeholder={loading ? 'Đang tải...' : DEVICE_FORM_PLACEHOLDERS.WORKSTATION}
                        disabled={loading}
                        showClear
                    />
                    {submitted && validationErrors.workstation && <small className="p-error">{validationErrors.workstation}</small>}
                </div>

                {/* Connection Type */}
                <div className="field">
                    <label className="mb-2 font-medium block">
                        {DEVICE_FORM_LABELS.CONNECTION_TYPE} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <Dropdown
                        className={`w-full ${submitted && validationErrors.device_protocol ? 'p-invalid' : ''}`}
                        value={connectionType}
                        options={CONNECTION_TYPE_OPTIONS}
                        onChange={(e) => setConnectionType(e.value)}
                        placeholder={DEVICE_FORM_PLACEHOLDERS.CONNECTION_TYPE}
                    />
                    {submitted && validationErrors.device_protocol && <small className="p-error">{validationErrors.device_protocol}</small>}
                </div>
            </div>
        </div>
    );
};

export default DeviceInfoForm;
