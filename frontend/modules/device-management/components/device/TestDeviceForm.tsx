import React, { useState, forwardRef, useImperativeHandle } from 'react';
import { z } from 'zod';

import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import { useSampleTypeOptions } from '@/modules/sample-type/hooks/useSampleTypeOptions';
import { useWorkstationOptions } from '@/modules/device-management/hooks/useWorkstationOptions';

const formSchema = z.object({
    device_name: z.string().min(1, 'Tên thiết bị là bắt buộc'),
    device_code: z.string().min(1, 'Mã thiết bị là bắt buộc'),
    device_protocol: z.string().min(1, 'Loại kết nối là bắt buộc'),
    device_protocol_name: z.string(),
    supplier: z.string().optional(),
    sample_type_code: z.string().min(1, 'Nhóm xét nghiệm là bắt buộc'),
    sample_type_name: z.string(),
    sample_type: z.string().min(1, 'Loại mẫu là bắt buộc'),
    workstation: z.string().min(1, 'Máy trạm kết nối là bắt buộc'),
    workstation_name: z.string()
});

type DeviceFormData = z.infer<typeof formSchema>;

const initialFormData: DeviceFormData = {
    device_name: '',
    device_code: '',
    device_protocol: '',
    device_protocol_name: '',
    supplier: '',
    sample_type_code: '',
    sample_type_name: '',
    sample_type: '',
    workstation: '',
    workstation_name: ''
};

const TestDeviceForm = forwardRef<{
    validateForm: () => boolean;
    formData: DeviceFormData;
    setInitialData: (data: DeviceFormData) => void;
}>((_, ref) => {
    const [formData, setFormData] = useState<DeviceFormData>(initialFormData);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitted, setSubmitted] = useState(false);

    // Workstation and sample type options (shared TanStack Query option hooks)
    const wsQuery = useWorkstationOptions();
    const stQuery = useSampleTypeOptions();
    const loading = wsQuery.isLoading || stQuery.isLoading;
    const workstationOptions: { label: string; value: string }[] = (wsQuery.data?.data ?? []).map((ws: { name: string; _id: string }) => ({
        label: ws.name,
        value: ws._id
    }));
    const sampleTypeOptions: { label: string; value: string; id: string }[] = (stQuery.data?.data ?? []).map((st: { type_name: string; sample_type_code: string; _id: string }) => ({
        label: st.type_name,
        value: st.sample_type_code,
        id: st._id
    }));

    const protocolOptions = [
        { label: 'TCP Client', value: 'tcp_client' },
        { label: 'TCP Server', value: 'tcp_server' },
        { label: 'Serial', value: 'serial' }
    ];

    const handleInputChange = <K extends keyof DeviceFormData>(key: K, value: DeviceFormData[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }));
        if (errors[key]) {
            setErrors(prev => {
                const updated = { ...prev };
                delete updated[key];
                return updated;
            });
        }
    };

    const validateForm = () => {
        setSubmitted(true);
        const result = formSchema.safeParse(formData);
        if (!result.success) {
            const validationErrors = result.error.errors.reduce((acc, error) => {
                acc[error.path[0]] = error.message;
                return acc;
            }, {} as Record<string, string>);
            setErrors(validationErrors);
            return false;
        }

        // (Removed write-only localStorage persistence of device form data — it had
        // no readers and left device config on shared workstations.)
        setErrors({});
        return true;
    };

    useImperativeHandle(ref, () => ({
        validateForm,
        formData,
        setInitialData: (data: DeviceFormData) => {
            setFormData(data || initialFormData);
            setErrors({});
            setSubmitted(false);
        }
    }));

    return (
        <div className="p-fluid" style={{ position: 'relative', minHeight: '40vh' }}>
            <div className="formgrid grid">
                <div className="p-3">
                    <h3 style={{ marginBottom: '15px' }}>Thông tin thiết bị xét nghiệm</h3>
                    <div className="formgrid grid">
                        <div className="field col-12">
                            <label htmlFor="device_name">Tên thiết bị <span style={{ color: 'red' }}>*</span></label>
                            <InputText
                                placeholder="Nhập tên thiết bị"
                                id="device_name"
                                value={formData.device_name || ''}
                                onChange={(e) => handleInputChange('device_name', e.target.value)}
                                className={submitted && errors.device_name ? "p-invalid" : ""}
                            />
                            {submitted && errors.device_name && <small className="p-error">{errors.device_name}</small>}
                        </div>
                        <div className="field col-12">
                            <label htmlFor="device_code">Mã thiết bị <span style={{ color: 'red' }}>*</span></label>
                            <InputText
                                placeholder="Nhập mã thiết bị"
                                id="device_code"
                                value={formData.device_code || ''}
                                onChange={(e) => handleInputChange('device_code', e.target.value)}
                                className={submitted && errors.device_code ? "p-invalid" : ""}
                            />
                            {submitted && errors.device_code && <small className="p-error">{errors.device_code}</small>}
                        </div>
                        <div className="field col-12">
                            <label htmlFor="supplier">Hãng sản xuất</label>
                            <InputText
                                placeholder="Nhập hãng sản xuất"
                                id="supplier"
                                value={formData.supplier || ''}
                                onChange={(e) => handleInputChange('supplier', e.target.value)}
                                className={submitted && errors.supplier ? "p-invalid" : ""}
                            />
                            {submitted && errors.supplier && <small className="p-error">{errors.supplier}</small>}
                        </div>
                        <div className="field col-12">
                            <label htmlFor="device_protocol">Loại kết nối <span style={{ color: 'red' }}>*</span></label>
                            <Dropdown
                                id="device_protocol"
                                value={formData.device_protocol || ''}
                                options={protocolOptions}
                                onChange={(e) => {
                                    const selectedOption = protocolOptions.find((option) => option.value === e.value);
                                    handleInputChange('device_protocol', e.value);
                                    handleInputChange('device_protocol_name', selectedOption ? selectedOption.label : '');
                                }}
                                placeholder="Chọn loại kết nối"
                                className={submitted && errors.device_protocol ? "p-invalid" : ""}
                            />
                            {submitted && errors.device_protocol && <small className="p-error">{errors.device_protocol}</small>}
                        </div>
                        <div className="field col-12">
                            <label htmlFor="sample_type_code">Mẫu xét nghiệm <span style={{ color: 'red' }}>*</span></label>
                            <Dropdown
                                id="sample_type_code"
                                value={formData.sample_type_code || ''}
                                options={sampleTypeOptions}
                                onChange={(e) => {
                                    const selectedOption = sampleTypeOptions.find((option) => option.value === e.value);
                                    handleInputChange('sample_type_code', e.value);
                                    handleInputChange('sample_type_name', selectedOption ? selectedOption.label : '');
                                    handleInputChange('sample_type', selectedOption ? selectedOption.id : '');
                                }}
                                placeholder={loading ? 'Đang tải...' : 'Chọn mẫu xét nghiệm'}
                                disabled={loading}
                                className={submitted && errors.sample_type_code ? "p-invalid" : ""}
                            />
                            {submitted && errors.sample_type_code && <small className="p-error">{errors.sample_type_code}</small>}
                        </div>
                        <div className="field col-12">
                            <label htmlFor="workstation">Máy trạm kết nối <span style={{ color: 'red' }}>*</span></label>
                            <Dropdown
                                id="workstation"
                                value={formData.workstation || ''}
                                options={workstationOptions}
                                onChange={(e) => {
                                    const selectedOption = workstationOptions.find((option) => option.value === e.value);
                                    handleInputChange('workstation', e.value);
                                    handleInputChange('workstation_name', selectedOption ? selectedOption.label : '');
                                }}
                                placeholder={loading ? 'Đang tải...' : 'Chọn máy trạm kết nối'}
                                disabled={loading}
                                className={submitted && errors.workstation ? "p-invalid" : ""}
                            />
                            {submitted && errors.workstation && <small className="p-error">{errors.workstation}</small>}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
});

export default TestDeviceForm;
