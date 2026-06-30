import { useRef, useState, useEffect } from 'react';
import { z } from 'zod';
import { useRouter } from 'next/navigation';

import { Calendar } from 'primereact/calendar';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';

import { showSuccess, showWarn, showError } from '@/modules/admin/api/globalToast';
import RBAC from '@/app/api/RBAC';
import { CreateTestRequest, UpdateTestRequest, GetPatientByCode } from '@/app/api/TestRequestApi';
import {
    fetchExternalTestRequest,
    isHisEndpointConfigured
} from '@/app/api/HisApi';

import SaveButton from '../../components/SaveButton';
import TestIndexTransfer, { TestIndexTransferRef } from '@/layout/components/TestIndexTransfer';
import LoadingOverlay from '@/layout/components/LoadingOverlay';
import CardHeader from '@/layout/components/CardHeader';

interface ManuallyTestRequestFormProps {
    editingData?: any;
    onEditComplete?: () => void;
}

const ManuallyTestRequestForm = ({ editingData, onEditComplete }: ManuallyTestRequestFormProps) => {
    const permissions = RBAC();
    const router = useRouter(); // Khởi tạo router
    const testIndexTransferRef = useRef<TestIndexTransferRef>(null);

    type FormData = {
        external_system_code: string;
        patient_code: string;
        patient_name: string;
        gender: number | null;
        dob: Date | null;
        phone: string;
        height: number | null;
        weight: number | null;
        blood_pressure: number | null;
        number_insurance: string;
        start_date: Date | null;
        end_date: Date | null;
        address: string;
        doctor: string;
        department: string;
        diagnosis: string;
        priority: number;
    };

    const [formData, setFormData] = useState<FormData>({
        external_system_code: '',
        patient_code: '',
        patient_name: '',
        gender: null,
        dob: null,
        phone: '',
        height: null,
        weight: null,
        blood_pressure: null,
        number_insurance: '',
        start_date: null,
        end_date: null,
        address: '',
        doctor: '',
        department: '',
        diagnosis: '',
        priority: 1
    });

    const formSchema = z.object({
        external_system_code: z.string().optional(),
        // patient_code: z.string().min(1, 'Mã bệnh nhân là bắt buộc'),
        patient_name: z.string()
            .min(1, 'Họ tên là bắt buộc')
            .refine((val) => !/\d/.test(val), {
                message: "Họ tên không được chứa số"
            }),
        gender: z.number({
            required_error: "Giới tính là bắt buộc",
            invalid_type_error: "Giới tính là bắt buộc"
        }).min(1, 'Giới tính là bắt buộc'),
        phone: z.string().optional(),
        height: z.number().positive('Chiều cao phải là số dương').optional().nullable(),
        weight: z.number().positive('Cân nặng phải là số dương').optional().nullable(),
        blood_pressure: z.number().positive('Huyết áp phải là số dương').optional().nullable(),
        address: z.string().optional(),
        doctor: z.string()
            .min(1, 'Bác sĩ chỉ định là bắt buộc')
            .refine((val) => !/\d/.test(val), {
                message: "Tên bác sĩ không được chứa số"
            }),
        department: z.string().min(1, 'Khoa là bắt buộc'),
        diagnosis: z.string().optional(),
        dob: z.date().nullable().refine((val) => val !== null, {
            message: "Ngày sinh là bắt buộc"
        }),
        number_insurance: z.string().max(15, 'Số thẻ BHYT không được quá 15 ký tự').optional(),
        start_date: z.date().nullable(), end_date: z.date().nullable(),
        priority: z.number().min(1, 'Mức ưu tiên là bắt buộc')
    }).refine((data) => {
        if (data.start_date && data.end_date) {
            return data.end_date >= data.start_date;
        }
        return true;
    }, {
        message: "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu",
        path: ["end_date"]
    });

    const genderOptions = [
        { label: 'Nam', value: 1 },
        { label: 'Nữ', value: 2 }
    ];

    const priorityOptions = [
        { label: 'Thường', value: 1 },
        { label: 'Chăm sóc cấp 1', value: 2 },
        { label: 'Cấp cứu', value: 3 }
    ];
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [targetData, setTargetData] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true); // Track initial data loading
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false); // Track form submission
    const [isHisConfigured, setIsHisConfigured] = useState<boolean>(true); // Default to true until we check

    // Check if HIS endpoint is configured when component mounts
    useEffect(() => {
        const checkHisConfig = () => {
            const configured = isHisEndpointConfigured();
            setIsHisConfigured(configured);
            // No toast message when HIS is not configured
        };

        checkHisConfig();

        // Simulate a short delay to ensure TestIndexTransfer component has time to load
        const timer = setTimeout(() => {
            setIsInitialLoading(false);
        }, 1000);

        return () => clearTimeout(timer);
    }, []);

    // Auto-fill form when editingData is provided
    useEffect(() => {
        if (editingData) {
            console.log('Filling form with editing data:', editingData);

            setFormData({
                external_system_code: editingData.test_request_code || '',
                patient_code: editingData.patient_code || '',
                patient_name: editingData.patient_name || '',
                gender: editingData.gender || null,
                dob: editingData.dob || null,
                phone: editingData.phone || '',
                height: editingData.height || null,
                weight: editingData.weight || null,
                blood_pressure: editingData.blood_pressure || null,
                number_insurance: editingData.number_insurance || '',
                start_date: editingData.start_date || null,
                end_date: editingData.end_date || null,
                address: editingData.address || '',
                doctor: editingData.doctor || '',
                department: editingData.department || '',
                diagnosis: editingData.diagnosis || '',
                priority: editingData.priority || 1
            });

            // Set selected tests if available
            if (editingData.test_lists && editingData.test_lists.length > 0 && testIndexTransferRef.current) {
                const testListCodes = editingData.test_lists.map((test: any) => test.test_list_code);
                console.log('Setting selected tests:', testListCodes);
                setTimeout(() => {
                    testIndexTransferRef.current?.updateSelectedTests(testListCodes);
                }, 500);
            }

            showSuccess('Dữ liệu đã được tải vào form', 'Chế độ chỉnh sửa', { life: 3000 });
        }
    }, [editingData]);

    const handleInputChange = <K extends keyof FormData>(key: K, value: FormData[K]) => {
        // Kiểm tra và ngăn chặn nhập số cho các trường họ tên và bác sĩ
        if (key === 'patient_name' || key === 'doctor') {
            const stringValue = value as string;
            if (/\d/.test(stringValue)) {
                setErrors({
                    ...errors,
                    [key]: key === 'patient_name' ? "Họ tên không được chứa số" : "Tên bác sĩ không được chứa số"
                });
                return;
            }
        }

        // Kiểm tra độ dài Số thẻ BHYT
        if (key === 'number_insurance') {
            const stringValue = value as string;
            if (stringValue.length > 15) {
                setErrors({
                    ...errors,
                    [key]: "Số thẻ BHYT không được quá 15 ký tự"
                });
                return;
            }
        }

        setFormData({ ...formData, [key]: value });
        if (errors[key]) {
            const updatedErrors = { ...errors };
            delete updatedErrors[key];
            setErrors(updatedErrors);
        }
    };

    const handleQueryExternalSystem = async () => {
        if (!formData.external_system_code) {
            showError('Vui lòng nhập mã chỉ định ngoài hệ thống', 'Lỗi');
            return;
        }

        // Set loading state to show the loading indicator on the button
        setIsLoading(true);

        try {
            // Use the API module instead of direct fetch
            const data = await fetchExternalTestRequest(formData.external_system_code);
            console.log('Retrieved external data:', data);

            // Parse dates from API response
            const dobDate = data.test_request.patient_infor.dob ? new Date(data.test_request.patient_infor.dob) : null;
            const startDate = data.test_request.patient_infor.insurance_info.start_date ?
                new Date(data.test_request.patient_infor.insurance_info.start_date) : null;
            const endDate = data.test_request.patient_infor.insurance_info.end_date ?
                new Date(data.test_request.patient_infor.insurance_info.end_date) : null;

            // Update form data with API response
            setFormData({
                ...formData,
                patient_code: data.test_request.patient_infor.patient_code || '',
                patient_name: data.test_request.patient_infor.patient_name || '',
                gender: data.test_request.patient_infor.gender || null,
                dob: dobDate,
                phone: data.test_request.patient_infor.phone || '',
                height: data.test_request.patient_infor.height || null,
                weight: data.test_request.patient_infor.weight || null,
                blood_pressure: data.test_request.patient_infor.blood_pressure || null,
                number_insurance: data.test_request.patient_infor.insurance_info.number_insurance || '',
                start_date: startDate,
                end_date: endDate,
                address: data.test_request.patient_infor.address || '',
                doctor: data.test_request.doctor_infor.doctor_name || '',
                department: data.test_request.doctor_infor.department || '',
                diagnosis: data.test_request.doctor_infor.diagnostic || '',
                priority: data.test_request.priority || 1
            });

            // Update test selections using the ref method
            if (data.test_lists && data.test_lists.length > 0 && testIndexTransferRef.current) {
                console.log('Received test list codes from API:', data.test_lists);
                // These are test_list_codes like TL100000001, TL100000003
                testIndexTransferRef.current.updateSelectedTests(data.test_lists);
            }

            showSuccess('Đã truy vấn và cập nhật thông tin thành công', 'Thành công', { life: 3000 });
        } catch (error: any) {
            console.error('Error fetching external system data:', error);
            // API-error toast removed: axios interceptor auto-shows the backend message.
        } finally {
            setIsLoading(false);
        }
    };

    const handlePatientCodeSearch = async () => {
        if (!formData.patient_code) {
            showError('Vui lòng nhập mã bệnh nhân', 'Lỗi');
            return;
        }

        setIsLoading(true);

        try {
            const result = await GetPatientByCode(formData.patient_code);
            console.log('Retrieved patient data:', result);

            if (result.success && result.data) {
                const patientData = result.data;

                // Parse dates from API response
                const dobDate = patientData.dob ? new Date(patientData.dob) : null;

                // Parse insurance info if exists
                let insuranceInfo = {
                    number_insurance: '',
                    start_date: null as Date | null,
                    end_date: null as Date | null
                };

                if (patientData.insurance_info) {
                    const parts = patientData.insurance_info.split(' - ');
                    if (parts.length === 3) {
                        insuranceInfo.number_insurance = parts[0];
                        insuranceInfo.start_date = parts[1] ? new Date(parts[1]) : null;
                        insuranceInfo.end_date = parts[2] ? new Date(parts[2]) : null;
                    }
                }

                // Update form data with patient information
                setFormData({
                    ...formData,
                    patient_name: patientData.patient_name || '',
                    gender: patientData.gender || null,
                    dob: dobDate,
                    phone: patientData.phone || '',
                    height: patientData.height || null,
                    weight: patientData.weight || null,
                    blood_pressure: patientData.blood_pressure || null,
                    address: patientData.address || '',
                    number_insurance: insuranceInfo.number_insurance,
                    start_date: insuranceInfo.start_date,
                    end_date: insuranceInfo.end_date
                });

                showSuccess('Đã tìm thấy và cập nhật thông tin bệnh nhân', 'Thành công', { life: 3000 });
            } else {
                showWarn(result.message || 'Không tìm thấy thông tin bệnh nhân với mã này', 'Không tìm thấy', { life: 3000 });
            }
        } catch (error: any) {
            console.error('Error fetching patient data:', error);
            // API-error toast removed: axios interceptor auto-shows the backend message.
        } finally {
            setIsLoading(false);
        }
    };

    const handlePatientCodeKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handlePatientCodeSearch();
        }
    };

    const handleDataChange = (newSourceData: any[], newTargetData: any[]) => {
        console.log('Data change received:', {
            sourceData: newSourceData,
            targetData: newTargetData
        });

        // Verify that source and target data have the expected properties
        if (newTargetData.length > 0) {
            console.log('Target item example:', newTargetData[0]);
        }

        // Update target data (selected tests)
        setTargetData(newTargetData);
    };

    const handleBlur = <K extends keyof FormData>(key: K) => {
        if (!formData[key] && key !== 'external_system_code' && key !== 'phone' && key !== 'height' && key !== 'weight' && key !== 'blood_pressure' && key !== 'number_insurance' && key !== 'start_date' && key !== 'end_date' && key !== 'diagnosis' && key !== 'address') {
            let fieldLabel = '';
            switch (key) {
                case 'patient_code':
                    fieldLabel = 'Mã bệnh nhân';
                    break;
                case 'patient_name':
                    fieldLabel = 'Họ tên';
                    break;
                case 'gender':
                    fieldLabel = 'Giới tính';
                    break;
                case 'doctor':
                    fieldLabel = 'Bác sĩ chỉ định';
                    break;
                case 'department':
                    fieldLabel = 'Khoa';
                    break;
                case 'priority':
                    fieldLabel = 'Mức ưu tiên';
                    break;
                case 'start_date':
                    fieldLabel = 'Hạn thẻ từ';
                    break;
                case 'end_date':
                    fieldLabel = 'Ngày kết thúc';
                    break;
                case 'dob':
                    fieldLabel = 'Ngày sinh';
                    break;
                default:
                    fieldLabel = 'Trường dữ liệu';
            }
            setErrors({ ...errors, [key]: `${fieldLabel} không được để trống` });
        }

        // Add date validation
        if (key === 'start_date' || key === 'end_date') {
            if (formData.start_date && formData.end_date && formData.end_date < formData.start_date) {
                setErrors({ ...errors, end_date: 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu' });
            } else {
                const updatedErrors = { ...errors };
                delete updatedErrors.end_date;
                setErrors(updatedErrors);
            }
        }
    };

    const handleReset = () => {
        // Reset form data to initial state
        setFormData({
            external_system_code: '',
            patient_code: '',
            patient_name: '',
            gender: null,
            dob: null,
            phone: '',
            height: null,
            weight: null,
            blood_pressure: null,
            number_insurance: '',
            start_date: null,
            end_date: null,
            address: '',
            doctor: '',
            department: '',
            diagnosis: '',
            priority: 1
        });

        // Clear errors
        setErrors({});

        // Reset TestIndexTransfer
        if (testIndexTransferRef.current) {
            testIndexTransferRef.current.resetSelections();
        }

        // Reset target data
        setTargetData([]);

        // Call onEditComplete if in edit mode
        if (editingData && onEditComplete) {
            onEditComplete();
        }
    };

    const handleSubmit = async () => {
        const result = formSchema.safeParse(formData);

        if (!result.success) {
            console.log('Target Data:', targetData); // Log dữ liệu từ TransferComponent
            const validationErrors = result.error.errors.reduce((acc, error) => {
                acc[error.path[0]] = error.message;
                return acc;
            }, {} as Record<string, string>);
            setErrors(validationErrors);
            return;
        }

        // Check if at least one test is selected
        if (targetData.length === 0) {
            showError('Vui lòng chọn ít nhất một dịch vụ xét nghiệm', 'Lỗi');
            return;
        }

        // Debug log to see the structure of targetData
        console.log('Target Data Structure:', targetData);

        setErrors({});

        // Make sure each item in targetData has a 'key' property (which is the ID)
        if (targetData.length > 0 && !targetData[0].hasOwnProperty('key')) {
            console.error('targetData items are missing the key property:', targetData);
            showError('Lỗi dữ liệu dịch vụ xét nghiệm, vui lòng chọn lại.', 'Lỗi');
            return;
        }

        // Set submitting state to show loading overlay
        setIsSubmitting(true);

        // Use the key property (ID) instead of the code property
        const testListIds = targetData.map(item => item.key);
        console.log('Test List IDs to submit:', testListIds);

        // Create patient_infor object
        const patientInfo: any = {
            patient_name: formData.patient_name,
            dob: formData.dob ? formData.dob.toLocaleDateString('en-CA').split('T')[0] : '',
            gender: genderOptions.find((option) => option.value === formData.gender)?.value || null,
            address: formData.address,
        };

        // Add optional fields if they have values
        if (formData.patient_code) {
            patientInfo.patient_code = formData.patient_code;
        }
        if (formData.phone) {
            patientInfo.phone = formData.phone;
        }
        if (formData.height) {
            patientInfo.height = formData.height;
        }
        if (formData.weight) {
            patientInfo.weight = formData.weight;
        }
        if (formData.blood_pressure) {
            patientInfo.blood_pressure = formData.blood_pressure;
        }

        // Only include insurance_info if number_insurance is not empty
        if (formData.number_insurance) {
            patientInfo.insurance_info = {
                number_insurance: formData.number_insurance,
                start_date: formData.start_date ? formData.start_date.toLocaleDateString('en-CA').split('T')[0] : '',
                end_date: formData.end_date ? formData.end_date.toLocaleDateString('en-CA').split('T')[0] : ''
            };
        }

        const formattedData = {
            test_request: {
                external_system_code: formData.external_system_code,
                doctor_infor: {
                    doctor_name: formData.doctor,
                    department: formData.department,
                    diagnostic: formData.diagnosis
                },
                patient_infor: patientInfo,
                priority: priorityOptions.find((option) => option.value === formData.priority)?.value || null
            },
            test_lists: testListIds
        };

        console.log('Formatted Form Data:', formattedData);
        try {
            let response;

            if (editingData) {
                // Update existing test request
                const updateData = {
                    ...formattedData,
                    test_request_id: editingData.test_request_id
                };
                console.log('Updating Test Request with ID:', editingData.test_request_id);
                response = await UpdateTestRequest(editingData.test_request_id, formattedData);
                console.log('Update Test Request Response:', response);
            } else {
                // Create new test request
                response = await CreateTestRequest(formattedData);
                console.log('Create Test Request Response:', response);
            }

            const newMessage = response.message || (editingData ? 'Cập nhật yêu cầu xét nghiệm thất bại' : 'Tạo yêu cầu xét nghiệm thất bại');

            if (response.success) {
                showSuccess(newMessage, 'Thành công', { life: 3000 });

                // Reset form and exit edit mode if updating
                if (editingData && onEditComplete) {
                    setTimeout(() => {
                        onEditComplete();
                        handleReset();
                        setIsSubmitting(false);
                    }, 1500);
                } else {
                    // Reset form sau khi tạo mới thành công và refresh trang hiện tại
                    setTimeout(() => {
                        handleReset();
                        if (onEditComplete) {
                            onEditComplete(); // Gọi callback để refresh dữ liệu ở trang cha
                        }
                        setIsSubmitting(false);
                    }, 1500); // Chờ 1.5 giây để người dùng đọc thông báo thành công
                }
            } else {
                showError(newMessage, 'Lỗi');
                // Reset submitting state if there's an error
                setIsSubmitting(false);
            }
        } catch (error) {
            console.error(`An error occurred while ${editingData ? 'updating' : 'creating'} test request:`, error);
            // API-error toast removed: axios interceptor auto-shows the backend message.
            // Reset submitting state if there's an error
            setIsSubmitting(false);
        }
    };

    return (
        <div className="layout-main overflow-hidden" style={{ marginBottom: '8px', position: 'relative' }}>
            {/* Loading overlay for initial data loading */}
            <LoadingOverlay
                visible={isInitialLoading}
                message="Đang tải dữ liệu..."
                subMessage="Vui lòng đợi trong giây lát"
            />

            {/* Loading overlay for form submission */}
            <LoadingOverlay
                visible={isSubmitting}
                message="Đang xử lý..."
                subMessage="Vui lòng đợi trong giây lát"
            />
            {/* Thông tin bệnh nhân */}
            <div className="p-field" style={{ marginBottom: '1rem', display: !isHisConfigured ? 'none' : 'block' }}>
                <div className="flex align-items-center gap-1">
                    <label htmlFor="external_system_code">Mã chỉ định ngoài hệ thống:</label>
                    <div className="flex-1">
                        <InputText
                            id="external_system_code"
                            placeholder="Nhập mã chỉ định ngoài hệ thống"
                            value={formData.external_system_code}
                            onChange={(e) => handleInputChange('external_system_code', e.target.value)}
                            className="w-full"
                            disabled={!isHisConfigured}
                        />
                    </div>
                    <Button
                        label="Truy vấn"
                        onClick={handleQueryExternalSystem}
                        loading={isLoading}
                        className="p-button-primary"
                        disabled={!isHisConfigured}
                    />
                </div>
            </div>
            <div className="flex flex-column lg:flex-row gap-2">
                <div className="flex-1">
                    <CardHeader
                        title={`Thông tin bệnh nhân ${editingData ? '(Đang chỉnh sửa)' : ''}`}
                        className="card"
                        headerStyle={{
                            backgroundColor: editingData ? '#FFE7D6' : '#A2D2F8',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '1.5rem'
                        }}
                        contentStyle={{ padding: '10px' }}
                    >
                        {editingData && (
                            <span style={{
                                fontSize: '0.9rem',
                                fontWeight: '500',
                                backgroundColor: 'rgba(255, 255, 255, 0.3)',
                                padding: '4px 8px',
                                borderRadius: '4px',
                                position: 'absolute',
                                right: '20px',
                                top: '10px'
                            }}>
                                Mã: {editingData.test_request_code}
                            </span>
                        )}
                        {/* Mã chỉ định */}
                        <div className="p-fluid formgrid grid">
                            {/* Mã BN, Họ tên, Giới tính, Ngày sinh - cùng 1 dòng */}
                            <div className="field col-12 lg:col-3">
                                <div className="flex align-items-center">
                                    <label htmlFor="patient_code" style={{ width: '35%', whiteSpace: 'nowrap', marginRight: '10px' }}>Mã BN: </label>
                                    <InputText
                                        id="patient_code"
                                        placeholder="Nhập mã BN và ấn Enter"
                                        value={formData.patient_code}
                                        onChange={(e) => handleInputChange('patient_code', e.target.value)}
                                        onKeyDown={handlePatientCodeKeyDown}
                                        onBlur={() => handleBlur('patient_code')}
                                    />
                                </div>
                                {errors.patient_code && <small className="p-error">{errors.patient_code}</small>}
                            </div>
                            <div className="field col-12 lg:col-3">
                                <div className="flex align-items-center">
                                    <label htmlFor="patient_name" style={{ width: '35%' }}>Họ tên: <span style={{ color: 'red' }}>*</span></label>
                                    <InputText id="patient_name" placeholder="Nguyễn Văn A" value={formData.patient_name} onChange={(e) => handleInputChange('patient_name', e.target.value)} onBlur={() => handleBlur('patient_name')} style={{ flex: 1 }} />
                                </div>
                                {errors.patient_name && <small className="p-error">{errors.patient_name}</small>}
                            </div>
                            <div className="field col-12 lg:col-3">
                                <div className="flex align-items-center">
                                    <label htmlFor="gender" style={{ width: '35%' }}>Giới tính: <span style={{ color: 'red' }}>*</span></label>
                                    <Dropdown id="gender" options={genderOptions} value={formData.gender} onChange={(e) => handleInputChange('gender', e.value)} placeholder="Chọn" style={{ flex: 1 }} />
                                </div>
                                {errors.gender && <small className="p-error">{errors.gender}</small>}
                            </div>
                            <div className="field col-12 lg:col-3">
                                <div className="flex align-items-center">
                                    <label htmlFor="dob" style={{ width: '35%', whiteSpace: 'nowrap', marginRight: '14px' }}>Ngày sinh: <span style={{ color: 'red' }}>*</span></label>
                                    <Calendar
                                        id="dob"
                                        dateFormat="dd/mm/yy"
                                        value={formData.dob || null}
                                        onChange={(e) => handleInputChange('dob', e.value || null)}
                                        onBlur={() => handleBlur('dob')}
                                        showIcon
                                        readOnlyInput={true}
                                        style={{ flex: 1 }}
                                    />
                                </div>
                                {errors.dob && <small className="p-error">{errors.dob}</small>}
                            </div>

                            {/* Chiều cao, Cân nặng, Huyết áp, Địa chỉ - cùng 1 dòng */}
                            <div className="field col-12 lg:col-3">
                                <div className="flex align-items-center">
                                    <label htmlFor="height" style={{ width: '35%' }}>Chiều cao (cm):</label>
                                    <InputText
                                        id="height"
                                        placeholder="Nhập chiều cao"
                                        value={formData.height?.toString() || ''}
                                        onChange={(e) => handleInputChange('height', e.target.value ? parseInt(e.target.value) : null)}
                                        style={{ flex: 1 }}
                                        keyfilter="pint"
                                    />
                                </div>
                                {errors.height && <small className="p-error">{errors.height}</small>}
                            </div>
                            <div className="field col-12 lg:col-3">
                                <div className="flex align-items-center">
                                    <label htmlFor="weight" style={{ width: '35%' }}>Cân nặng (kg):</label>
                                    <InputText
                                        id="weight"
                                        placeholder="Nhập cân nặng"
                                        value={formData.weight?.toString() || ''}
                                        onChange={(e) => handleInputChange('weight', e.target.value ? parseInt(e.target.value) : null)}
                                        style={{ flex: 1 }}
                                        keyfilter="pint"
                                    />
                                </div>
                                {errors.weight && <small className="p-error">{errors.weight}</small>}
                            </div>
                            <div className="field col-12 lg:col-3">
                                <div className="flex align-items-center">
                                    <label htmlFor="blood_pressure" style={{ width: '35%' }}>Huyết áp:</label>
                                    <InputText
                                        id="blood_pressure"
                                        placeholder="Nhập huyết áp"
                                        value={formData.blood_pressure?.toString() || ''}
                                        onChange={(e) => handleInputChange('blood_pressure', e.target.value ? parseInt(e.target.value) : null)}
                                        style={{ flex: 1 }}
                                        keyfilter="pint"
                                    />
                                </div>
                                {errors.blood_pressure && <small className="p-error">{errors.blood_pressure}</small>}
                            </div>
                            <div className="field col-12 lg:col-3">
                                <div className="flex align-items-center">
                                    <label htmlFor="address" style={{ marginRight: '10px' }}>Địa chỉ: </label>
                                    <InputText id="address" placeholder="Nhập địa chỉ" value={formData.address} onChange={(e) => handleInputChange('address', e.target.value)} style={{ flex: 1 }} />
                                </div>
                                {errors.address && <small className="p-error">{errors.address}</small>}
                            </div>

                            {/* Số điện thoại */}
                            {/* <div className="field col-12 lg:col-6">
                                <div className="flex align-items-center">
                                    <label htmlFor="phone" style={{ width: '20%', marginRight: '10px' }}>Số điện thoại:</label>
                                    <InputText id="phone" placeholder="Nhập số điện thoại" value={formData.phone} onChange={(e) => handleInputChange('phone', e.target.value)} style={{ flex: 1 }} />
                                </div>
                                {errors.phone && <small className="p-error">{errors.phone}</small>}
                            </div> */}

                            {/* Số thẻ BHYT, Hạn thẻ */}
                            <div className="field col-12 lg:col-4">
                                <div className="flex align-items-center">
                                    <label htmlFor="number_insurance" style={{ marginRight: '10px' }}>Số BHYT:</label>
                                    <InputText id="number_insurance" placeholder="Nhập số thẻ BHYT" value={formData.number_insurance} onChange={(e) => handleInputChange('number_insurance', e.target.value)} style={{ flex: 1 }} />
                                </div>
                                {errors.number_insurance && <small className="p-error">{errors.number_insurance}</small>}
                            </div>
                            <div className="field col-12 lg:col-4">
                                <div className="flex align-items-center">
                                    <label htmlFor="from" style={{ marginRight: '10px' }}>Hạn thẻ từ:</label>
                                    <Calendar
                                        id="from"
                                        dateFormat="dd/mm/yy"
                                        value={formData.start_date || null}
                                        onChange={(e) => handleInputChange('start_date', e.value || null)}
                                        onBlur={() => handleBlur('start_date')}
                                        showIcon
                                        readOnlyInput={true}
                                        disabled={!formData.number_insurance}
                                        style={{ flex: 1 }}
                                    />
                                </div>
                                {errors.start_date && <small className="p-error">{errors.start_date}</small>}
                            </div>
                            <div className="field col-12 lg:col-4">
                                <div className="flex align-items-center">
                                    <label htmlFor="to" style={{ marginRight: '10px' }}>Đến:</label>
                                    <Calendar
                                        id="to"
                                        dateFormat="dd/mm/yy"
                                        value={formData.end_date || null}
                                        onChange={(e) => handleInputChange('end_date', e.value || null)}
                                        onBlur={() => handleBlur('end_date')}
                                        showIcon
                                        readOnlyInput={true}
                                        disabled={!formData.number_insurance}
                                        style={{ flex: 1 }}
                                    />
                                </div>
                                {errors.end_date && <small className="p-error">{errors.end_date}</small>}
                            </div>
                        </div>
                    </CardHeader>

                    <CardHeader
                        title="Thông tin chuẩn đoán sơ bộ"
                        className="card"
                        headerStyle={{ fontSize: '1.5rem' }}
                        contentStyle={{ padding: '10px' }}
                    >
                        <div className="p-fluid formgrid grid">
                            <div className="field col-12 lg:col-4">
                                <div className="flex align-items-center">
                                    <label htmlFor="priority" style={{ width: '50%', marginRight: '10px', whiteSpace: 'nowrap' }}>Mức ưu tiên: <span style={{ color: 'red' }}>*</span></label>
                                    <Dropdown id="priority" options={priorityOptions} value={formData.priority} onChange={(e) => handleInputChange('priority', e.value)} onBlur={() => handleBlur('priority')} placeholder="Chọn mức ưu tiên" style={{ flex: 1 }} />
                                </div>
                                {errors.priority && <small className="p-error">{errors.priority}</small>}
                            </div>
                            <div className="field col-12 lg:col-4">
                                <div className="flex align-items-center">
                                    <label htmlFor="doctor" style={{ width: '50%', marginRight: '10px' }}>Bác sĩ chỉ định: <span style={{ color: 'red' }}>*</span></label>
                                    <InputText id="doctor" placeholder="Nhập tên bác sĩ" value={formData.doctor} onChange={(e) => handleInputChange('doctor', e.target.value)} onBlur={() => handleBlur('doctor')} style={{ flex: 1 }} />
                                </div>
                                {errors.doctor && <small className="p-error">{errors.doctor}</small>}
                            </div>
                            <div className="field col-12 lg:col-4">
                                <div className="flex align-items-center">
                                    <label htmlFor="department" style={{ width: '30%', marginRight: '10px' }}>Khoa: <span style={{ color: 'red' }}>*</span></label>
                                    <InputText id="department" placeholder="Nhập khoa" value={formData.department} onChange={(e) => handleInputChange('department', e.target.value)} onBlur={() => handleBlur('department')} style={{ flex: 1 }} />
                                </div>
                                {errors.department && <small className="p-error">{errors.department}</small>}
                            </div>

                            <div className="field col-12">
                                <div className="flex align-items-center">
                                    <label htmlFor="diagnosis" style={{ width: '15%', marginRight: '10px' }}>Chẩn đoán:</label>
                                    <InputText id="diagnosis" placeholder="Nhập chẩn đoán sơ bộ" value={formData.diagnosis} onChange={(e) => handleInputChange('diagnosis', e.target.value)} style={{ flex: 1 }} />
                                </div>
                                {errors.diagnosis && <small className="p-error">{errors.diagnosis}</small>}
                            </div>
                        </div>
                    </CardHeader>
                </div>

                <CardHeader
                    title="Dịch vụ xét nghiệm"
                    className="card flex-2"
                    headerStyle={{ fontSize: '1.5rem' }}
                    contentStyle={{ flex: 1, padding: '10px', height: '100%' }}
                >
                    <TestIndexTransfer
                        onDataChange={handleDataChange}
                        ref={testIndexTransferRef}
                    />
                </CardHeader>
            </div>

            {/* Thông tin xét nghiệm */}
            {/* Nút Submit và Reset */}
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '50px',
                    marginTop: '10px',
                    padding: '0 11px'
                }}
            >
                <div style={{ width: '200px' }}>
                    <Button
                        label="Đặt lại"
                        icon="pi pi-refresh"
                        onClick={handleReset}
                        outlined
                        style={{
                            width: '100%',
                            borderColor: '#805B36',
                            color: '#805B36'
                        }}
                    />
                </div>
                <div style={{ width: '200px' }}>
                    <SaveButton
                        label={editingData ? "Cập nhật" : "Lưu"}
                        onClick={handleSubmit}
                        permissions={permissions}
                    />
                </div>
            </div>
        </div>
    );
};

export default ManuallyTestRequestForm;
