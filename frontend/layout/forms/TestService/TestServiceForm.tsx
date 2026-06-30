'use client';

import { useEffect, useState } from 'react';
import { z } from 'zod';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/modules/admin/api/api';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';
import { queryKeys } from '@/config/queryKeys';
import { useSampleTypeOptions } from '@/modules/sample-type/hooks/useSampleTypeOptions';
import { useTestCatalogueOptions } from '@/modules/master-data/hooks/useTestCatalogueOptions';
import { useTestListsOptions } from '@/modules/master-data/hooks/useTestListsOptions';

import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputNumber } from 'primereact/inputnumber';
import { Tooltip } from 'primereact/tooltip';

import { MdQueue } from 'react-icons/md';

import RBAC from '@/app/api/RBAC';

import SaveButton from '../../components/SaveButton';
import TestIndexDatatable from '@/layout/components/TestListComponents/TestIndexDatatable';

// Import TestData type from TestIndexDatatable
import type { TestData } from '@/layout/components/TestListComponents/TestIndexDatatable';

type Props = {
    title: string;
    readOnly?: boolean;
};

const TestServiceForm = ({ title, readOnly = false }: Props) => {
    const params = useParams();
    const router = useRouter();
    const testListId = params?.id as string;
    const isEditMode = !!testListId;

    const permissions = RBAC();

    const formSchema = z.object({
        test_service_code: z.string().min(1, 'Mã dịch vụ là bắt buộc'),
        test_service_name: z.string().min(1, 'Tên dịch vụ là bắt buộc'),
        test_list_name: z.string().nullable(),
        test_list_id: z.string().min(1, 'Loại xét nghiệm là bắt buộc'),
        sample_type_name: z.string().min(1, 'Danh mục mẫu là bắt buộc'),
        sample_type_id: z.string().min(1, 'Danh mục mẫu là bắt buộc'),
        description: z.string().nullable(),
        test_catalogue_name: z.string().nullable(),
        test_catalogue_id: z.string().nullable(),
        status: z.boolean().default(true),
        far_appointment_days: z.number().nullable(),
        near_appointment_hours: z.number().nullable(),
    }).refine((data) => {
        const hasNearAppointment = data.near_appointment_hours && data.near_appointment_hours > 0;
        const hasFarAppointment = data.far_appointment_days && data.far_appointment_days > 0;
        return hasNearAppointment || hasFarAppointment;
    }, {
        message: 'Phải nhập ít nhất một trong hai trường: Hẹn gần hoặc Hẹn xa',
        path: ['appointment_validation']
    });

    type FormData = z.infer<typeof formSchema>;
    const [formData, setFormData] = useState<FormData>({
        test_service_code: '',
        test_service_name: '',
        test_list_name: '',
        test_list_id: '',
        sample_type_name: '',
        sample_type_id: '',
        description: '',
        test_catalogue_name: '',
        test_catalogue_id: '',
        status: true,
        far_appointment_days: null,
        near_appointment_hours: null,
    });

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [initialTestIndices, setInitialTestIndices] = useState<string[]>([]);

    // Add state for test indices data from API
    const [testIndicesData, setTestIndicesData] = useState<any[]>([]);
    const [currentTestIndices, setCurrentTestIndices] = useState<any[]>([]);

    const queryClient = useQueryClient();

    // Mount option fetches via shared TanStack reference hooks (replaces the old
    // fetchAllData: 3 parallel calls). Each `.data` is the RAW response.
    const tcq = useTestCatalogueOptions();
    const tlq = useTestListsOptions();
    const stq = useSampleTypeOptions();

    // Raw arrays used for lookups — derived from the same query data the
    // dropdown options are built from.
    // NOTE: useTestCatalogueOptions returns ALL catalogues; preserve the form's
    // original ?status=true behaviour by filtering to active client-side.
    const allTestCatalogues: any[] = (tcq.data?.data ?? []).filter((c: any) => c.status === true);
    const allTestLists: any[] = tlq.data?.data ?? [];
    const allSampleTypes: any[] = stq.data?.data ?? [];

    // Options cho dropdown sau khi lọc. These remain stateful because they are
    // overridden imperatively later (filterTestListsByTestCatalogue overrides
    // testListOptions; the detail-load effect narrows sampleTypeOptions). They
    // are seeded from the query data by the sync effect below.
    const [sampleTypeOptions, setSampleTypeOptions] = useState<{ label: string; value: string }[]>([]);
    const [testListOptions, setTestListOptions] = useState<{ label: string; value: string }[]>([]);
    const [testCatalogueOptions, setTestCatalogueOptions] = useState<{ label: string; value: string }[]>([]);

    const handleInputChange = <K extends keyof FormData>(key: K, value: FormData[K]) => {
        setFormData({ ...formData, [key]: value });
        if (errors[key]) {
            const updatedErrors = { ...errors };
            delete updatedErrors[key];
            setErrors(updatedErrors);
        }
    };

    const handleBlur = <K extends keyof FormData>(key: K) => {
        // Only validate required fields on blur
        if (key === 'test_service_name' && !formData[key]) {
            setErrors({ ...errors, [key]: 'Tên dịch vụ không được để trống' });
        }
        // Note: test_service_code, description are optional so no validation needed on blur
        // sample_type_id and test_catalogue_id are handled by dropdowns
    };

    // Seed dropdown option states from the shared reference queries (replaces
    // fetchAllData's setTestCatalogueOptions/setTestListOptions/setSampleTypeOptions).
    // Kept as state-syncing effects because these option lists are later
    // overridden imperatively (filter-by-catalogue, detail-load narrowing).
    useEffect(() => {
        const formattedOptions = allTestCatalogues.map((catalogue: {
            test_catalogue_name: string;
            test_catalogue_code: string;
            _id: string
        }) => ({
            label: catalogue.test_catalogue_name,
            value: catalogue._id
        }));
        setTestCatalogueOptions(formattedOptions);
    }, [tcq.data]);

    useEffect(() => {
        const formattedOptions = allTestLists.map((testList: { test_list_name: string; _id: string }) => ({
            label: testList.test_list_name,
            value: testList._id
        }));
        setTestListOptions(formattedOptions);
    }, [tlq.data]);

    useEffect(() => {
        const formattedOptions = allSampleTypes.map((sampleType: { type_name: string; _id: string }) => ({
            label: sampleType.type_name,
            value: sampleType._id
        }));
        setSampleTypeOptions(formattedOptions);
    }, [stq.data]);

    // Preserve the prior toast-on-error UX for the option fetches.
    useEffect(() => {
        if (tcq.error) {
            console.error('Error fetching test catalogues:', tcq.error);
        }
    }, [tcq.error]);

    useEffect(() => {
        if (tlq.error) {
            console.error('Error fetching all test lists:', tlq.error);
        }
    }, [tlq.error]);

    useEffect(() => {
        if (stq.error) {
            console.error('Error fetching all sample types:', stq.error);
        }
    }, [stq.error]);

    // Edit/detail-mode detail fetch (replaces the old GET /test-lists/{id}
    // useEffect). Kept keyed + enabled on testListId; placeholderData preserves
    // data while refetching.
    const detailQuery = useQuery({
        queryKey: queryKeys.testLists.detail(testListId),
        queryFn: () => api.get(`/test-lists/${testListId}`).then((r) => r.data),
        enabled: !!testListId,
        placeholderData: (p) => p,
    });

    // Detail-mode error toast (the old fetch's catch branch).
    useEffect(() => {
        if (detailQuery.error) {
            console.error('Error fetching test list data:', detailQuery.error);
        }
    }, [detailQuery.error]);

    // When the detail data arrives, populate formData + test-indices (reproduces
    // the old fetchTestListData mapping exactly, including the readOnly path and
    // the chained filterTestListsByTestCatalogue call).
    useEffect(() => {
        if (!isEditMode) return;
        const response = detailQuery.data;
        if (!response) return;

        if (response.success) {
            const testListData = response.data;

            // Get the test catalogue ID if it exists
            const testCatalogueId = testListData.test_catalogue &&
                testListData.test_catalogue.length > 0 ?
                testListData.test_catalogue[0]._id : '';

            // Set form data
            setFormData({
                test_service_code: testListData.test_list_code,
                test_service_name: testListData.test_list_name,
                test_list_id: testListId,
                test_list_name: testListData.test_list_name,
                sample_type_name: testListData.sample_type.type_name,
                sample_type_id: testListData.sample_type._id,
                description: testListData.description || '',
                test_catalogue_name: testListData.test_catalogue &&
                    testListData.test_catalogue.length > 0 ?
                    testListData.test_catalogue[0].test_catalogue_name : '',
                test_catalogue_id: testCatalogueId,
                status: testListData.status,
                far_appointment_days: testListData.far_appointment_days || null,
                near_appointment_hours: testListData.near_appointment_hours || null
            });

            // Set sample type options
            if (testListData.sample_type) {
                setSampleTypeOptions([{
                    label: testListData.sample_type.type_name,
                    value: testListData.sample_type._id
                }]);
            }

            // Set test indices data for the datatable
            if (testListData.test_indices && Array.isArray(testListData.test_indices)) {
                console.log('Setting test indices data:', testListData.test_indices);
                setTestIndicesData(testListData.test_indices);
                const testIndicesIds = testListData.test_indices.map((index: any) => index.test_index_id || index._id);
                setInitialTestIndices(testIndicesIds);
            }

            // If there's a test catalogue ID, filter test lists
            if (testCatalogueId) {
                filterTestListsByTestCatalogue(testCatalogueId);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [detailQuery.data, isEditMode, testListId]);

    // Lọc danh mục xét nghiệm dựa trên gói dịch vụ đã chọn
    const filterTestListsByTestCatalogue = async (testCatalogueId: string) => {
        if (!testCatalogueId) {
            setTestListOptions([]);
            return;
        }

        try {
            const response = await api.get(`/test-lists?test_catalogue=${testCatalogueId}&limit=100`);
            if (response.data && response.data.success && Array.isArray(response.data.data)) {
                const filteredOptions = response.data.data.map((testList: { test_list_name: string; _id: string }) => ({
                    label: testList.test_list_name,
                    value: testList._id
                }));
                setTestListOptions(filteredOptions);
            }
        } catch (error) {
            console.error('Error fetching filtered test lists:', error);
        }
    };

    // Lấy và thiết lập mẫu xét nghiệm từ danh mục xét nghiệm đã chọn
    const setSampleTypeFromTestList = async (testListId: string) => {
        if (!testListId) return;

        try {
            const response = await api.get(`/test-lists/${testListId}`);
            if (response.data && response.data.success && response.data.data) {
                const testList = response.data.data;
                const sampleTypeId = testList.sample_type._id;
                const sampleTypeName = testList.sample_type.type_name;

                // Cập nhật loại mẫu trong form
                setFormData(prevData => ({
                    ...prevData,
                    sample_type_id: sampleTypeId,
                    sample_type_name: sampleTypeName
                }));
            }
        } catch (error) {
            console.error('Error fetching sample type from test list:', error);
        }
    };

    const validateForm = () => {
        const newErrors: Record<string, string> = {};

        // Required: test_service_code
        if (!formData.test_service_code || !formData.test_service_code.trim()) {
            newErrors.test_service_code = 'Mã dịch vụ là bắt buộc';
        }

        // Required: test_service_name
        if (!formData.test_service_name || !formData.test_service_name.trim()) {
            newErrors.test_service_name = 'Tên dịch vụ là bắt buộc';
        }

        // Required: test_list_id (Loại xét nghiệm)
        if (!formData.test_list_id) {
            newErrors.test_list_id = 'Loại xét nghiệm là bắt buộc';
        }

        // Required: sample_type_id
        if (!formData.sample_type_id) {
            newErrors.sample_type_id = 'Danh mục mẫu là bắt buộc';
        }

        // Validate appointment fields - chỉ cần một trong hai
        const hasNearAppointment = formData.near_appointment_hours && formData.near_appointment_hours > 0;
        const hasFarAppointment = formData.far_appointment_days && formData.far_appointment_days > 0;

        if (!hasNearAppointment && !hasFarAppointment) {
            newErrors.appointment_validation = 'Phải nhập ít nhất một trong hai trường: Hẹn gần hoặc Hẹn xa';
        }

        // Validate individual appointment values if they are entered
        if (formData.near_appointment_hours !== null && formData.near_appointment_hours <= 0) {
            newErrors.near_appointment_hours = 'Số giờ hẹn gần phải lớn hơn 0';
        }
        if (formData.far_appointment_days !== null && formData.far_appointment_days <= 0) {
            newErrors.far_appointment_days = 'Số ngày hẹn xa phải lớn hơn 0';
        }

        // Note: description, test_catalogue_id, status, and test_indices are optional
        // test_indices will be validated by the datatable component

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    // Handle test indices data change from TestIndexDatatable
    const handleTestIndicesChange = (data: any[]) => {
        console.log('TestIndexDatatable data received:', data);
        setCurrentTestIndices(data);
    };

    // Convert TestData format from TestIndexDatatable back to API format
    const convertTestDataToApiFormat = (testData: any[]) => {
        console.log('Converting testData to API format:', testData);
        const result = testData
            .filter(item => item.test_index_id) // Only include items with valid test_index_id
            .map(item => {
                // Combine range values into the API format
                const maleRangeValues = [item.canNam1, item.canNam2, item.canNam3, item.canNam4]
                    .filter(val => val && val.trim() !== '');
                const maleRange = maleRangeValues.length > 0 ? maleRangeValues.join('-') : '';

                const femaleRangeValues = [item.canNu1, item.canNu2, item.canNu3, item.canNu4]
                    .filter(val => val && val.trim() !== '');
                const femaleRange = femaleRangeValues.length > 0 ? femaleRangeValues.join('-') : '';

                // Build ranges object with only non-empty values
                const ranges: any = {};
                if (femaleRange) ranges.female = femaleRange;
                if (maleRange) ranges.male = maleRange;
                if (item.giaTriBinhThuong && item.giaTriBinhThuong.trim()) {
                    ranges.normal_values = item.giaTriBinhThuong.trim();
                }
                if (item.red && item.red.trim()) ranges.red = item.red.trim();
                if (item.blue && item.blue.trim()) ranges.blue = item.blue.trim();
                if (item.yellow && item.yellow.trim()) ranges.yellow = item.yellow.trim(); // Map yellow field

                const apiItem: any = {
                    test_index_id: item.test_index_id,
                    order: parseInt(item.stt) || 1
                };

                // Add optional fields only if they have values
                if (item.donVi && item.donVi.trim()) {
                    apiItem.unit = item.donVi.trim();
                }
                if (item.doTuoi && item.doTuoi.trim()) {
                    apiItem.range_age = item.doTuoi.trim();
                }
                if (Object.keys(ranges).length > 0) {
                    apiItem.ranges = ranges;
                }

                return apiItem;
            });
        console.log('Converted API format:', result);
        return result;
    };

    // Add function to handle API update for test indices only
    const handleTestIndicesApiUpdate = async (testData: TestData[]): Promise<boolean> => {
        if (!isEditMode || !testListId) {
            console.log('Not in edit mode or no testListId available');
            return false;
        }

        try {
            // Convert test indices data from TestData format to API format
            const formattedTestIndices = convertTestDataToApiFormat(testData);

            // Prepare minimal payload for test indices update
            const payload = {
                test_indices: formattedTestIndices
            };

            // Call API to update only test indices
            const response = await api.put(`/test-lists/${testListId}`, payload);

            if (response.data && response.data.success) {
                // Update current test indices state
                setCurrentTestIndices(testData);
                return true;
            } else {
                return false;
            }
        } catch (error) {
            console.error('Error updating test indices:', error);
            return false;
        }
    };

    // Add function to handle full form update (same as handleSubmit but for API call from datatable)
    const handleFullFormUpdate = async (testData: TestData[]): Promise<boolean> => {
        if (!isEditMode || !testListId) {
            console.log('Not in edit mode or no testListId available');
            return false;
        }

        // Validate form first
        if (!validateForm()) {
            return false;
        }

        try {
            // Convert test indices data from TestData format to API format
            const formattedTestIndices = convertTestDataToApiFormat(testData);

            // Prepare data according to API requirements (same as handleSubmit)
            const payload: any = {
                test_list_code: formData.test_service_code.trim(),
                test_list_name: formData.test_service_name,
                sample_type: formData.sample_type_id,
                test_indices: formattedTestIndices
            };

            // Add appointment fields only if they have values
            if (formData.far_appointment_days && formData.far_appointment_days > 0) {
                payload.far_appointment_days = formData.far_appointment_days;
            }
            if (formData.near_appointment_hours && formData.near_appointment_hours > 0) {
                payload.near_appointment_hours = formData.near_appointment_hours;
            }

            // Add optional fields only if they have values
            if (formData.test_catalogue_id) {
                payload.test_catalogue = [formData.test_catalogue_id];
            }
            if (formData.description && formData.description.trim()) {
                payload.description = formData.description.trim();
            }
            if (formData.status !== undefined) {
                payload.status = formData.status;
            }

            console.log('Full update payload being sent to API:', payload);

            // Update existing test list
            const response = await api.put(`/test-lists/${testListId}`, payload);

            if (response.data && response.data.success) {
                // Update current test indices state
                setCurrentTestIndices(testData);
                return true;
            } else {
                return false;
            }

        } catch (error: any) {
            console.error('Error in full form update:', error);
            return false;
        }
    };

    const handleSubmit = async () => {
        if (!validateForm()) {
            showError('Vui lòng điền đầy đủ thông tin bắt buộc', 'Lỗi');
            return;
        }

        setIsSubmitting(true);

        try {
            // Convert test indices data from TestData format to API format
            const formattedTestIndices = convertTestDataToApiFormat(currentTestIndices);

            // Prepare data according to API requirements
            const payload: any = {
                test_list_code: formData.test_service_code.trim(),
                test_list_name: formData.test_service_name,
                sample_type: formData.sample_type_id,
                test_indices: formattedTestIndices
            };

            // Add appointment fields only if they have values
            if (formData.far_appointment_days && formData.far_appointment_days > 0) {
                payload.far_appointment_days = formData.far_appointment_days;
            }
            if (formData.near_appointment_hours && formData.near_appointment_hours > 0) {
                payload.near_appointment_hours = formData.near_appointment_hours;
            }

            // Add optional fields only if they have values
            if (formData.test_catalogue_id) {
                payload.test_catalogue = [formData.test_catalogue_id];
            }
            if (formData.description && formData.description.trim()) {
                payload.description = formData.description.trim();
            }
            if (formData.status !== undefined) {
                payload.status = formData.status;
            }

            console.log('Payload being sent to API:', payload);

            let response;

            if (isEditMode) {
                // Update existing test list
                response = await api.put(`/test-lists/${testListId}`, payload);
            } else {
                // Create new test list
                response = await api.post('/test-lists', payload);
            }


            // Invalidate the test-lists cache so the list page is fresh on return.
            queryClient.invalidateQueries({ queryKey: queryKeys.testLists.all });

            showSuccess(
                isEditMode
                    ? 'Đã cập nhật dịch vụ xét nghiệm thành công'
                    : 'Đã lưu dịch vụ xét nghiệm thành công',
                'Thành công'
            );
            // Navigate back to list page after successful submission
            setTimeout(() => {
                router.push('/test_service_management');
            }, 1500);


        } catch (error: any) {
            console.error('Error submitting form:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="card">
            <div style={{ display: "flex", alignItems: "center", gap: "10px", paddingBottom: "0" }}>
                <MdQueue size={50} />
                <h2>{title}</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', position: 'relative', padding: '0px' }}>
                <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: 'bold', color: 'black' }}>
                    <span>Dịch vụ xét nghiệm</span>
                </div>

                {/* Dòng 1: Mã dịch vụ, Tên dịch vụ, Gói dịch vụ, Loại xét nghiệm */}
                <div className="p-fluid formgrid grid" style={{ padding: '10px' }}>
                    <div className="field col-3">
                        <label htmlFor="test_service_code">Mã dịch vụ: <span style={{ color: 'red' }}>*</span></label>
                        <InputText
                            id="test_service_code"
                            placeholder="Nhập mã dịch vụ"
                            value={formData.test_service_code}
                            onChange={(e) => handleInputChange('test_service_code', e.target.value)}
                            onBlur={() => handleBlur('test_service_code')}
                            disabled={readOnly}
                        />
                        {errors.test_service_code && <small className="p-error">{errors.test_service_code}</small>}
                    </div>

                    <div className="field col-3">
                        <label htmlFor="test_service_name">Tên dịch vụ:<span style={{ color: 'red' }}>*</span></label>
                        <InputText
                            id="test_service_name"
                            placeholder="Nhập tên dịch vụ"
                            value={formData.test_service_name}
                            onChange={(e) => handleInputChange('test_service_name', e.target.value)}
                            onBlur={() => handleBlur('test_service_name')}
                            disabled={readOnly}
                        />
                        {errors.test_service_name && <small className="p-error">{errors.test_service_name}</small>}
                    </div>

                    <div className="field col-3">
                        <label htmlFor="test_catalogue_id">Gói dịch vụ xét nghiệm:</label>
                        <Dropdown
                            id="test_catalogue_id"
                            value={formData.test_catalogue_id}
                            options={testCatalogueOptions}
                            onChange={(e) => {
                                const selectedOption = testCatalogueOptions.find((option) => option.value === e.value);
                                setFormData({
                                    ...formData,
                                    test_catalogue_id: e.value,
                                    test_catalogue_name: selectedOption ? selectedOption.label : ''
                                });

                                // Lọc danh mục xét nghiệm theo gói dịch vụ (optional)
                                filterTestListsByTestCatalogue(e.value);
                            }}
                            placeholder={'Chọn gói dịch vụ'}
                            disabled={readOnly}
                        />
                        {errors.test_catalogue_id && <small className="p-error">{errors.test_catalogue_id}</small>}
                    </div>

                    <div className="field col-3">
                        <label htmlFor="test_list_id">Loại xét nghiệm: <span style={{ color: 'red' }}>*</span></label>
                        <Dropdown
                            id="test_list_id"
                            value={formData.test_list_id}
                            options={testListOptions}
                            onChange={(e) => {
                                const selectedOption = testListOptions.find((option) => option.value === e.value);
                                setFormData({
                                    ...formData,
                                    test_list_id: e.value,
                                    test_list_name: selectedOption ? selectedOption.label : ''
                                });
                            }}
                            placeholder={'Chọn loại xét nghiệm'}
                            disabled={readOnly}
                        />
                        {errors.test_list_id && <small className="p-error">{errors.test_list_id}</small>}
                    </div>
                </div>

                {/* Dòng 2: Danh mục mẫu, hẹn gần, hẹn xa, Mô tả */}
                <div className="p-fluid formgrid grid" style={{ padding: '10px' }}>
                    <div className="field col-3">
                        <label htmlFor="sample_type_id">Danh mục mẫu: <span style={{ color: 'red' }}>*</span></label>
                        <Dropdown
                            id="sample_type_id"
                            value={formData.sample_type_id}
                            options={sampleTypeOptions}
                            onChange={(e) => {
                                const selectedOption = sampleTypeOptions.find((option) => option.value === e.value);
                                setFormData({
                                    ...formData,
                                    sample_type_id: e.value,
                                    sample_type_name: selectedOption ? selectedOption.label : ''
                                });
                            }}
                            placeholder={'Loại mẫu xét nghiệm'}
                            disabled={readOnly}
                        />
                        {errors.sample_type_id && <small className="p-error">{errors.sample_type_id}</small>}
                    </div>

                    <div className="field col-3">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <label htmlFor="near_appointment_hours">Hẹn gần (giờ):</label>
                            {formData.near_appointment_hours && formData.near_appointment_hours > 0 && !readOnly && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFormData({
                                            ...formData,
                                            near_appointment_hours: null
                                        });
                                        // Clear any appointment validation errors
                                        if (errors.appointment_validation) {
                                            const updatedErrors = { ...errors };
                                            delete updatedErrors.appointment_validation;
                                            setErrors(updatedErrors);
                                        }
                                    }}
                                    style={{
                                        padding: '2px 6px',
                                        fontSize: '12px',
                                        backgroundColor: '#dc3545',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '4px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Xóa
                                </button>
                            )}
                        </div>
                        <InputNumber
                            id="near_appointment_hours"
                            placeholder="Thời gian hẹn trả kết quả"
                            value={formData.near_appointment_hours}
                            disabled={readOnly || (formData.far_appointment_days !== null && formData.far_appointment_days > 0)}
                            onValueChange={(e) => {
                                const value = e.value ?? null;
                                handleInputChange('near_appointment_hours', value);
                                // Clear any appointment validation errors
                                if (errors.appointment_validation) {
                                    const updatedErrors = { ...errors };
                                    delete updatedErrors.appointment_validation;
                                    setErrors(updatedErrors);
                                }
                            }}
                            min={0.1}
                            step={0.1}
                            mode="decimal"
                            showButtons={!readOnly}
                            tooltip="Chỉ chọn 1 trong 2 (Hẹn gần/Hẹn xa)"
                            tooltipOptions={{ position: 'top' }}
                        />
                        {errors.near_appointment_hours && <small className="p-error">{errors.near_appointment_hours}</small>}
                        {formData.far_appointment_days && formData.far_appointment_days > 0 && (
                            <small style={{ color: '#6c757d', fontStyle: 'italic' }}>
                                Bị vô hiệu hóa vì đã chọn hẹn xa
                            </small>
                        )}
                    </div>

                    <div className="field col-3">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <label htmlFor="far_appointment_days">Hẹn xa (ngày):</label>
                            {formData.far_appointment_days && formData.far_appointment_days > 0 && !readOnly && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFormData({
                                            ...formData,
                                            far_appointment_days: null
                                        });
                                        // Clear any appointment validation errors
                                        if (errors.appointment_validation) {
                                            const updatedErrors = { ...errors };
                                            delete updatedErrors.appointment_validation;
                                            setErrors(updatedErrors);
                                        }
                                    }}
                                    style={{
                                        padding: '2px 6px',
                                        fontSize: '12px',
                                        backgroundColor: '#dc3545',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '4px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Xóa
                                </button>
                            )}
                        </div>
                        <InputNumber
                            id="far_appointment_days"
                            placeholder="Thời gian hẹn trả kết quả"
                            value={formData.far_appointment_days}
                            disabled={readOnly || (formData.near_appointment_hours !== null && formData.near_appointment_hours > 0)}
                            onValueChange={(e) => {
                                const value = e.value ?? null;
                                handleInputChange('far_appointment_days', value);
                                // Clear any appointment validation errors
                                if (errors.appointment_validation) {
                                    const updatedErrors = { ...errors };
                                    delete updatedErrors.appointment_validation;
                                    setErrors(updatedErrors);
                                }
                            }}
                            min={0.1}
                            step={0.1}
                            mode="decimal"
                            showButtons={!readOnly}
                            tooltip="Chỉ chọn 1 trong 2 (Hẹn gần/Hẹn xa)"
                            tooltipOptions={{ position: 'top' }}
                        />
                        {errors.far_appointment_days && <small className="p-error">{errors.far_appointment_days}</small>}
                        {formData.near_appointment_hours && formData.near_appointment_hours > 0 && (
                            <small style={{ color: '#6c757d', fontStyle: 'italic' }}>
                                Bị vô hiệu hóa vì đã chọn hẹn gần
                            </small>
                        )}
                    </div>

                    <div className="field col-3">
                        <label htmlFor="description">Mô tả:</label>
                        <InputText
                            id="description"
                            placeholder="Nhập mô tả..."
                            value={formData.description ?? ''}
                            onChange={(e) => handleInputChange('description', e.target.value)}
                            disabled={readOnly}
                        />
                        {errors.description && <small className="p-error">{errors.description}</small>}
                    </div>
                </div>

                {/* Hiển thị lỗi validation cho appointment */}
                {errors.appointment_validation && (
                    <div style={{ padding: '0 10px' }}>
                        <small className="p-error" style={{ fontSize: '14px', fontWeight: 'bold' }}>
                            {errors.appointment_validation}
                        </small>
                    </div>
                )}

                <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: 'bold', color: 'black', marginBottom: '12px' }}>
                        <span>Chỉ số xét nghiệm</span>
                    </div>

                    <TestIndexDatatable
                        testIndicesData={testIndicesData}
                        onDataChange={handleTestIndicesChange}
                        testListId={isEditMode ? testListId : undefined}
                        onApiUpdate={isEditMode ? handleTestIndicesApiUpdate : undefined}
                        onFullUpdate={isEditMode ? handleFullFormUpdate : undefined}
                        formData={formData}
                        readOnly={readOnly}
                    />


                </div>

                {!readOnly && (
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            marginTop: '10px',
                            marginBottom: '20px',
                            padding: '0 11px'
                        }}
                    >
                        <div style={{ width: '200px' }}>
                            <SaveButton
                                label={isEditMode ? "Cập nhật" : "Lưu dịch vụ"}
                                onClick={handleSubmit}
                                permissions={permissions}
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default TestServiceForm;