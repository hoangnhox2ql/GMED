import { useEffect, useState } from 'react';
import { z } from 'zod';

import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';

import RBAC from '@/app/api/RBAC';
import { ListSampleTypes } from '@/app/api/sample_type/SampleTypeApi';
import { GetTestLists } from '@/app/api/TestListApi';

import SaveButton from '../../components/SaveButton';
import TestIndexTransfer from '@/layout/components/TestIndexTransfer';

const PrintBarCodeForm = () => {
    const permissions = RBAC();

    const formSchema = z.object({
        test_service_code: z.string().min(1, 'Mã dịch vụ là bắt buộc'),
        test_service_name: z.string().min(1, 'Tên dịch vụ là bắt buộc'),
        test_list_name: z.string().min(1, 'Danh mục chỉ định là bắt buộc'),
        test_list_id: z.string().nullable(),
        sample_type_name: z.string().min(1, 'Loại mẫu xét nghiệm là bắt buộc'),
        sample_type_id: z.string().nullable(),
        description: z.string().nullable()
    });

    type FormData = z.infer<typeof formSchema>;
    const [formData, setFormData] = useState<FormData>({
        test_service_code: '',
        test_service_name: '',
        test_list_name: '',
        test_list_id: '',
        sample_type_name: '',
        sample_type_id: '',
        description: ''
    });

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [sourceData, setSourceData] = useState<any[]>([]);
    const [targetData, setTargetData] = useState<any[]>([]);
    const [inputNumberValue, setInputNumberValue] = useState<number | null>(null);
    // const [loading, setLoading] = useState(false);

    const [sampleTypeOptions, setSampleTypeOptions] = useState<{ label: string; value: string }[]>([]);
    const [testListOptions, setTestListOptions] = useState<{ label: string; value: string }[]>([]);

    const handleInputChange = <K extends keyof FormData>(key: K, value: FormData[K]) => {
        setFormData({ ...formData, [key]: value });
        if (errors[key]) {
            const updatedErrors = { ...errors };
            delete updatedErrors[key];
            setErrors(updatedErrors);
        }
    };
    const handleDataChange = (newSourceData: any[], newTargetData: any[]) => {
        setSourceData(newSourceData);
        setTargetData(newTargetData);
    };
    const handleBlur = <K extends keyof FormData>(key: K) => {
        if (!formData[key]) {
            let fieldLabel = '';
            switch (key) {
                case 'test_service_code':
                    fieldLabel = 'Mã dịch vụ';
                    break;
                case 'test_service_name':
                    fieldLabel = 'Tên dịch vụ';
                    break;
                default:
                    fieldLabel = 'Trường dữ liệu';
            }
            setErrors({ ...errors, [key]: `${fieldLabel} không được để trống` });
        }
    };

    useEffect(() => {
        const fetchTestList = async () => {
            // setLoading(true);
            try {
                const result = await GetTestLists(1, 10); // Gọi API từ TestListApi.tsx
                if (result) {
                    if (Array.isArray(result.data)) {
                        const formattedOptions = result.data.map((testList: { test_list_name: string; test_code: string; _id: string }) => ({
                            label: testList.test_list_name,
                            value: testList._id
                        }));
                        setTestListOptions(formattedOptions);
                    }
                }
            } catch (error) {
                console.error('Error fetching test list:', error);
            }
        };
        fetchTestList();
        const fetchSampleType = async () => {
            // setLoading(true);
            try {
                const result = await ListSampleTypes(); // Gọi API từ SampleTypeApi.tsx
                if (result) {
                    if (Array.isArray(result.data)) {
                        const formattedOptions = result.data.map((sampleType: { type_name: string; sample_type_code: string; _id: string }) => ({
                            label: sampleType.type_name,
                            value: sampleType._id
                        }));
                        setSampleTypeOptions(formattedOptions);
                    }
                }
            } catch (error) {
                console.error('Error fetching sample type:', error);
            }
        };
        fetchSampleType();
    }, []);

    const handleSubmit = async () => {
        console.log('ok');
    };

    return (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', position: 'relative', gap: '15px' }}>
            <h2>In barcode</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', padding: '0px' }}>
                <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: 'bold', color: 'black' }}>
                    <span>Dịch vụ xét nghiệm</span>
                </div>
                <TestIndexTransfer onDataChange={handleDataChange} />
            </div>

            <div className="card" style={{ padding: '0px', borderBottomLeftRadius: '0px', borderBottomRightRadius: '0px' }}>
                <div style={{ backgroundColor: '#A2D2F8', padding: '10px', marginBottom: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: 'bold', color: 'black' }}>
                    <span>Cài đặt in</span>
                </div>
                <div className="grid formgrid col-12">
                    {/* Mã dịch vụ, Danh mục xét nghiệm, Mô tả  */}
                    <div className="p-fluid formgrid grid col-10">
                        <div className="field col-9">
                            <label htmlFor="sample_type_id">Mẫu xét nghiệm:</label>
                            <Dropdown
                                id="sample_type_id"
                                value={formData.sample_type_id}
                                options={sampleTypeOptions}
                                onChange={(e) => {
                                    const selectedOption = sampleTypeOptions.find((option) => option.value === e.value);
                                    setFormData({
                                        ...formData,
                                        sample_type_id: e.value,
                                        sample_type_name: selectedOption ? selectedOption.label : '' // Lưu tên của sample type
                                        // sample_type_id: selectedOption ? selectedOption.id : ''
                                    });
                                }}
                                placeholder={'Chọn danh mục xét nghiệm'}
                            // disabled={loading}
                            />

                            {errors.sample_type_code && <small className="p-error">{errors.sample_type_code}</small>}
                        </div>

                        <div className="field col-4">
                            <label htmlFor="description">Số lượng tem:</label>
                            <InputNumber value={inputNumberValue} onValueChange={(e) => setInputNumberValue(e.value ?? null)} showButtons mode="decimal"></InputNumber>
                        </div>

                        <div className="field col-5">
                            <label htmlFor="test_list_id">Chọn máy in:</label>
                            <Dropdown
                                id="test_list_id"
                                value={formData.test_list_id}
                                options={testListOptions}
                                onChange={(e) => {
                                    const selectedOption = sampleTypeOptions.find((option) => option.value === e.value);
                                    setFormData({
                                        ...formData,
                                        test_list_id: e.value,
                                        test_list_name: selectedOption ? selectedOption.label : '' // Lưu tên của sample type
                                        // sample_type_id: selectedOption ? selectedOption.id : ''
                                    });
                                }}
                            // disabled={loading}
                            />

                            {errors.sample_type_code && <small className="p-error">{errors.sample_type_code}</small>}
                        </div>
                    </div>
                    <div className="col-2 mt-7">
                        <Button severity="secondary" raised label="In barcode" style={{ width: '200px', height: '50px' }} />
                    </div>
                </div>
            </div>

            <div
                style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    padding: '0 11px'
                }}
            >
                <div style={{ width: '260px' }}>
                    <SaveButton label="Cập nhật trạng thái chỉ định" onClick={handleSubmit} permissions={permissions} />
                </div>
            </div>
        </div>
    );
};

export default PrintBarCodeForm;
