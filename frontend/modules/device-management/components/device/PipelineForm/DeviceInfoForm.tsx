import React, { memo } from 'react';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { CONNECTION_TYPE_OPTIONS, DEVICE_FORM_LABELS, DEVICE_FORM_PLACEHOLDERS } from '@/modules/device-management/constants/device.constant';
import { DeviceInfoStepProps } from '@/modules/device-management/interfaces/device-form.interfaces';

// !TODO: Khi dùng bàn phím tab chọn dropbox như mẫu xét nghiệm và dùng enter để chọn thì cơ chế tab bị nhảy ra ngoài form, khi tab tiếp thì không bào input tiếp theo
type Props = DeviceInfoStepProps;

const DeviceInfoForm: React.FC<Props> = ({
    formData,
    updateField,
    connectionType,
    setConnectionType,
    workstations,
    sampleTypes,
    selectedWorkstation,
    setSelectedWorkstation,
    selectedSampleType,
    setSelectedSampleType,
    submitted,
    validationErrors,
    loading
}) => {
    return (
        <div className="card card-child card-blue">
            <div className="card-header">
                <span className="card-title h3">Thông Tin Thiết Bị</span>
            </div>
            <div className="grid">
                <div className="col-6">
                    <label className="font-medium block">
                        {DEVICE_FORM_LABELS.DEVICE_CODE} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <InputText
                        className={`w-full ${submitted && validationErrors['device_code'] ? 'p-invalid' : ''}`}
                        value={formData.device_code}
                        onChange={(e) => updateField('device_code', e.target.value)}
                        placeholder={DEVICE_FORM_PLACEHOLDERS.DEVICE_CODE}
                    />
                    {submitted && validationErrors['device_code'] && <small className="p-error">{validationErrors['device_code']}</small>}
                </div>
                <div className="col-6">
                    <label className="font-medium block">
                        {DEVICE_FORM_LABELS.DEVICE_NAME} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <InputText
                        className={`w-full ${submitted && validationErrors['device_name'] ? 'p-invalid' : ''}`}
                        value={formData.device_name}
                        onChange={(e) => updateField('device_name', e.target.value)}
                        placeholder={DEVICE_FORM_PLACEHOLDERS.DEVICE_NAME}
                    />
                    {submitted && validationErrors['device_name'] && <small className="p-error">{validationErrors['device_name']}</small>}
                </div>
                <div className="col-12">
                    <label className="font-medium block">{DEVICE_FORM_LABELS.SUPPLIER}</label>
                    <InputText className={`w-full ${submitted && validationErrors['supplier'] ? 'p-invalid' : ''}`} value={formData.supplier} onChange={(e) => updateField('supplier', e.target.value)} placeholder={DEVICE_FORM_PLACEHOLDERS.SUPPLIER} />
                    {submitted && validationErrors['supplier'] && <small className="p-error">{validationErrors['supplier']}</small>}
                </div>
                <div className="col-12">
                    <label className="font-medium block">
                        {DEVICE_FORM_LABELS.SAMPLE_TYPE} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <Dropdown
                        className={`w-full ${submitted && validationErrors['sample_type'] ? 'p-invalid' : ''}`}
                        value={selectedSampleType}
                        options={sampleTypes}
                        optionLabel="label"
                        optionValue="value"
                        onChange={(e) => setSelectedSampleType(e.value)}
                        placeholder={loading ? 'Đang tải...' : DEVICE_FORM_PLACEHOLDERS.SAMPLE_TYPE}
                        disabled={loading}
                    />
                    {submitted && validationErrors['sample_type'] && <small className="p-error">{validationErrors['sample_type']}</small>}
                </div>
                <div className="col-12">
                    <label className="font-medium block">
                        {DEVICE_FORM_LABELS.WORKSTATION} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <Dropdown
                        className={`w-full ${submitted && validationErrors['workstation'] ? 'p-invalid' : ''}`}
                        value={selectedWorkstation}
                        options={workstations}
                        optionLabel="label"
                        optionValue="value"
                        onChange={(e) => setSelectedWorkstation(e.value)}
                        placeholder={loading ? 'Đang tải...' : DEVICE_FORM_PLACEHOLDERS.WORKSTATION}
                        disabled={loading}
                    />
                    {submitted && validationErrors['workstation'] && <small className="p-error">{validationErrors['workstation']}</small>}
                </div>
                <div className="col-12">
                    <label className="font-medium block">
                        {DEVICE_FORM_LABELS.CONNECTION_TYPE} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <Dropdown
                        className={`w-full ${submitted && validationErrors['device_protocol'] ? 'p-invalid' : ''}`}
                        value={connectionType}
                        options={CONNECTION_TYPE_OPTIONS}
                        optionLabel="label"
                        optionValue="value"
                        onChange={(e) => setConnectionType(e.value as any)}
                        placeholder={DEVICE_FORM_PLACEHOLDERS.CONNECTION_TYPE}
                    />
                    {submitted && validationErrors['device_protocol'] && <small className="p-error">{validationErrors['device_protocol']}</small>}
                </div>
            </div>
        </div>
    );
};

export default memo(DeviceInfoForm);
