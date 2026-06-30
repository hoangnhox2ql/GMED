'use client';

import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { Splitter, SplitterPanel } from 'primereact/splitter';
import { Tag } from 'primereact/tag';
import { Calendar } from 'primereact/calendar';
import { Dropdown } from 'primereact/dropdown';
import { Message } from 'primereact/message';
import { BreadCrumb } from 'primereact/breadcrumb';
import { Dialog } from 'primereact/dialog';
import { MultiSelect } from 'primereact/multiselect';

import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import CardHeader from '../../../layout/components/CardHeader';
import ExpandTable, { ColumnConfig } from '../../../layout/components/ExpandTable';
import { api } from '../../../modules/admin/api/api';
import { getApiErrorMessage } from '@/modules/admin/api/apiError';
import { showSuccess, showWarn } from '@/modules/admin/api/globalToast';
import { TestRequestTestListStatus, TestRequestTestListStatusColors } from '../../../enums/test-request-test-list.enum';

interface PatientInfo {
    patient_code: string;
    patient_name: string;
    dob: string;
    gender: number;
    address: string;
    phone: string;
    weight: number;
    height: number;
    blood_pressure: number;
    insurance_info: string;
}

interface DoctorInfo {
    doctor_name: string;
    department: string;
    diagnostic: string;
}

interface TestResult {
    lis_lab_indicator_id: string;
    lab_indicator_value: string | null;
    device_lab_indicator_value: string | null;
    ranges: {
        female: string;
        male: string;
        normal_values: string;
    };
    unit: string;
    order: number;
    range_age: string;
    created_at: string | null;
    updated_at: string | null;
    entered_by: any;
    reviewed_by: any;
}

interface TestList {
    test_list_name: string;
    sample_code: string | null;
    test_result_id: string | null;
    near_appointment: string | null;
    far_appointment: string | null;
    status?: number;
    results: TestResult[];
}

interface Device {
    _id: string;
    device_code: string;
    device_name: string;
    device_type: string;
    supplier: string;
    status: number;
    technical_link: any;
    sample_type: {
        _id: string;
        sample_type_code: string;
        type_name: string;
    };
    workstation: {
        _id: string;
        name: string;
    };
    device_test_indexes: any[];
}

interface TestRequestData {
    test_request: {
        _id: string;
        priority: number;
        doctor_infor: DoctorInfo;
        patient_infor: PatientInfo;
        status_logs: string[];
        status: number;
        request_date: string;
        test_request_code: string;
        sample_code: string;
        sample_id: string;
        sample_type_id: string;
    };
    test_results: TestList[];
}

const TestResultPage: React.FC = () => {
    const [sampleId, setSampleId] = useState<string>('');
    // Submitted (applied) sample id — separate from the input `sampleId`. Only a
    // confirmed search (button / Enter) promotes the input into this value, which
    // is what the main data query keys off.
    const [submittedSampleId, setSubmittedSampleId] = useState<string>('');
    const [error, setError] = useState<string>('');
    const [selectedTest, setSelectedTest] = useState<TestList | null>(null);
    const [selectedTestResults, setSelectedTestResults] = useState<any[]>([]);
    const [canEditResults, setCanEditResults] = useState<boolean>(false);
    const [saving, setSaving] = useState<boolean>(false);

    // Analysis dialog states
    const [analyzeDialogVisible, setAnalyzeDialogVisible] = useState<boolean>(false);
    const [selectedDevices, setSelectedDevices] = useState<string[]>([]);
    const [deviceSampleTypeId, setDeviceSampleTypeId] = useState<string>('');
    const [selectedTestForAnalysis, setSelectedTestForAnalysis] = useState<TestList | null>(null);

    // MAIN DATA — search GET /test-requests/sample/:id
    const {
        data: testDataResult,
        isLoading: testDataIsLoading,
        isFetching: testDataIsFetching,
        error: testDataError,
        refetch: refetchTestData,
    } = useQuery({
        queryKey: queryKeys.samples.detail(submittedSampleId),
        queryFn: () =>
            api
                .get(`/test-requests/sample/${submittedSampleId}`)
                .then(r => r.data.data as TestRequestData),
        enabled: !!submittedSampleId.trim(),
        placeholderData: (prev) => prev,
    });

    const testData: TestRequestData | null = testDataResult ?? null;
    const loading = testDataIsLoading || testDataIsFetching;

    // Convert the query error into the existing <Message severity="error"> UX.
    useEffect(() => {
        if (testDataError) {
            setError('Không tìm thấy thông tin Sample ID hoặc có lỗi xảy ra');
            // Reset selection when a search fails (matches prior catch behaviour).
            setSelectedTest(null);
            setSelectedTestResults([]);
            setCanEditResults(false);
        }
    }, [testDataError]);

    const handleSearch = async () => {
        if (!sampleId.trim()) {
            setError('Vui lòng nhập Sample ID');
            return;
        }

        setError('');

        const trimmed = sampleId.trim();
        // Reset selected test when a new search is issued (matches prior behaviour).
        setSelectedTest(null);
        setSelectedTestResults([]);
        setCanEditResults(false);

        if (trimmed === submittedSampleId) {
            // Same value — the query key is unchanged, so re-search explicitly.
            refetchTestData();
        } else {
            setSubmittedSampleId(trimmed);
        }
    };

    // DEVICES — GET /devices?sample_type=:id, gated on a selected sample type.
    const {
        data: devicesData,
        isLoading: devicesIsLoading,
        isFetching: devicesIsFetching,
        error: devicesError,
    } = useQuery({
        queryKey: queryKeys.devices.list({ sample_type: deviceSampleTypeId }),
        queryFn: () =>
            api
                .get(`/devices?sample_type=${deviceSampleTypeId}`)
                .then(r =>
                    r.data && r.data.success && Array.isArray(r.data.data)
                        ? (r.data.data as Device[])
                        : ([] as Device[])
                ),
        enabled: !!deviceSampleTypeId,
    });

    const availableDevices: Device[] = devicesData ?? [];
    const loadingDevices = devicesIsLoading || devicesIsFetching;

    // Preserve the prior toast-on-error UX for device loading.
    useEffect(() => {
        if (devicesError) {
            console.error('Error fetching devices:', devicesError);
            // API-error toast removed — the axios interceptor auto-shows the backend message.
        }
    }, [devicesError]);

    const getTestListStatusDisplay = (status: number) => {
        const statusConfig = TestRequestTestListStatusColors[status as keyof typeof TestRequestTestListStatusColors];

        if (statusConfig) {
            return {
                label: statusConfig.text,
                backgroundColor: statusConfig.backgroundColor,
                color: statusConfig.color
            };
        }

        // Default for unknown status
        return {
            label: 'Không xác định',
            backgroundColor: '#EAEAEA',
            color: '#6C757D'
        };
    };

    const getGenderDisplay = (gender: number) => {
        return gender === 1 ? 'Nam' : gender === 2 ? 'Nữ' : 'Khác';
    };

    const calculateAge = (dob: string) => {
        const birthDate = new Date(dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age;
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('vi-VN');
    };

    const formatDateTime = (dateString: string) => {
        return new Date(dateString).toLocaleString('vi-VN');
    };

    const checkOutOfRange = (resultValue: string, normalRange: string): boolean => {
        if (!resultValue || !normalRange) return false;

        const numericValue = parseFloat(resultValue);
        if (isNaN(numericValue)) return false;

        // Parse different normal range formats
        // Format 1: "4.0-11.0" or "3.0-5.7%" 
        const simpleRangeMatch = normalRange.match(/^(\d+\.?\d*)\s*-\s*(\d+\.?\d*)/);
        if (simpleRangeMatch) {
            const min = parseFloat(simpleRangeMatch[1]);
            const max = parseFloat(simpleRangeMatch[2]);
            return numericValue < min || numericValue > max;
        }

        // Format 2: "2.3-3-5.7-6.4" (multiple ranges)
        const multiRangeMatch = normalRange.match(/(\d+\.?\d*)-(\d+\.?\d*)-(\d+\.?\d*)-(\d+\.?\d*)/);
        if (multiRangeMatch) {
            const min = parseFloat(multiRangeMatch[1]);
            const max = parseFloat(multiRangeMatch[4]);
            return numericValue < min || numericValue > max;
        }

        return false;
    };

    // These columns are no longer needed since we use DataTable directly

    const handleSaveResults = async () => {
        if (!testData || !selectedTest || !selectedTestResults.length) {
            setError('Không có dữ liệu để lưu');
            return;
        }

        // Only submit indicators that actually have a value. The create endpoint
        // rejects empty values; partial entry is done by OMITTING the un-entered
        // indicators (they can be filled in later via the update flow).
        const filledResults = selectedTestResults.filter(
            (result) => (result.lab_indicator_value ?? '').toString().trim() !== ''
        );

        if (!filledResults.length) {
            setError('Hãy nhập giá trị cho ít nhất một chỉ số trước khi lưu');
            return;
        }

        setSaving(true);
        setError('');

        try {
            // Prepare payload according to API requirements
            const payload = {
                sample_code: testData.test_request.sample_code,
                result_value: filledResults.map(result => ({
                    lis_lab_indicator_id: result.lis_lab_indicator_id,
                    lab_indicator_value: result.lab_indicator_value,
                    status: true
                }))
            };

            await api.post('/test-results', payload);

            // Show success message (you might want to add Toast component)
            console.log('Kết quả đã được lưu thành công');

            // Reset form state
            setCanEditResults(false);
            setSelectedTest(null);
            setSelectedTestResults([]);

            // Reload the page data with the current sample ID
            await refetchTestData();

        } catch (error: any) {
            console.error('Lỗi khi lưu kết quả:', error);
            setError(getApiErrorMessage(error, 'Có lỗi xảy ra khi lưu kết quả'));
        } finally {
            setSaving(false);
        }
    };

    const handleTestSelection = (test: TestList) => {
        setSelectedTest(test);

        // Prepare results for the selected test
        const formattedResults = test.results.map(result => ({
            test_name: test.test_list_name,
            normal_range: result.ranges?.normal_values || 'N/A',
            ...result
        }));

        setSelectedTestResults(formattedResults);
        setCanEditResults(false); // Reset edit permission when selecting new test
    };

    const handleCopyLabToResult = () => {
        const updatedResults = selectedTestResults.map(result => ({
            ...result,
            lab_indicator_value: result.device_lab_indicator_value || result.lab_indicator_value
        }));

        setSelectedTestResults(updatedResults);
        setCanEditResults(true); // Allow editing after copying LAB results
    };

    // Analysis functions
    const showAnalyzeDialog = (test: TestList) => {
        setSelectedTestForAnalysis(test);
        setSelectedDevices([]);
        // Use sample_type_id from test data if available — drives the devices query.
        if (testData?.test_request?.sample_type_id) {
            setDeviceSampleTypeId(testData.test_request.sample_type_id);
        }
        setAnalyzeDialogVisible(true);
    };

    const hideAnalyzeDialog = () => {
        setAnalyzeDialogVisible(false);
        setSelectedDevices([]);
        setSelectedTestForAnalysis(null);
    };

    const handleAnalyzeSample = async () => {
        if (!selectedTestForAnalysis || selectedDevices.length === 0 || !testData) {
            showWarn('Vui lòng chọn ít nhất một thiết bị để phân tích', 'Cảnh báo');
            return;
        }

        try {
            const response = await api.put(`/samples/analyze/${testData.test_request.sample_id}`, {
                devices: selectedDevices
            });

            if (response.status === 200) {
                showSuccess('Đã gửi mẫu đến thiết bị phân tích', 'Thành công');
                hideAnalyzeDialog();
                // Refresh data
                await refetchTestData();
            }
        } catch (error) {
            console.error("Error analyzing sample:", error);
            // API-error toast removed — the axios interceptor auto-shows the backend message.
        }
    };

    // Breadcrumb configuration
    const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
    const breadcrumbItems = [
        { label: 'Quản lý chỉ định xét nghiệm' },
        { label: 'Phân tích xét nghiệm', to: '/test_result' }];

    return (

        <div className="layout-main">
            <style jsx>{`
                .custom-splitter .p-splitter-gutter {
                    background-color: #dee2e6 !important;
                    width: 6px !important;
                    border: none !important;
                    cursor: col-resize !important;
                }
                
                .custom-splitter .p-splitter-gutter:hover {
                    background-color: #adb5bd !important;
                }
                
                .custom-splitter .p-splitter-gutter-handle {
                    display: none;
                }
                
                .left-panel-container {
                    overflow-x: auto;
                    min-width: 100%;
                }
                
                .right-panel-container {
                    overflow-x: auto;
                    min-width: 100%;
                }
                
                @media (max-width: 768px) {
                    .custom-splitter {
                        flex-direction: column !important;
                    }
                }
            `}</style>
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />
            <Splitter
                style={{ height: 'calc(100vh - 100px)' }}
                className="custom-splitter"
            >
                <SplitterPanel
                    className="flex align-items-start justify-content-center p-3"
                    size={50}
                    minSize={25}
                    style={{ minWidth: '400px' }}
                >
                    <div
                        className="w-full h-full flex flex-column gap-3 left-panel-container"
                        style={{
                            minWidth: '400px',
                            overflow: 'hidden'
                        }}
                    >
                        {/* Search Section */}
                        <div className="p-1" style={{ minWidth: '400px' }}>
                            <div className="flex align-items-center gap-3">
                                <label htmlFor="sampleId" className="font-semibold">
                                    Tìm kiếm Sample ID:
                                </label>
                                <InputText
                                    id="sampleId"
                                    value={sampleId}
                                    onChange={(e) => setSampleId(e.target.value)}
                                    placeholder="Nhập Sample ID"
                                    className="flex-1"
                                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                />
                                <Button
                                    label="Tìm kiếm"
                                    onClick={handleSearch}
                                    loading={loading}
                                    icon="pi pi-search"
                                />
                            </div>
                            {error && (
                                <Message severity="error" text={error} className="mt-2" />
                            )}
                        </div>
                        {/* Patient Information */}
                        <CardHeader title="Thông Tin Bệnh Nhân">
                            {testData ? (
                                <div className="flex flex-wrap gap-4 align-items-center">
                                    <div className="field-inline">
                                        <label className="font-semibold">Họ tên:</label>
                                        <span className="ml-2">{testData.test_request.patient_infor.patient_name}</span>
                                    </div>
                                    <div className="field-inline">
                                        <label className="font-semibold">Tuổi:</label>
                                        <span className="ml-2">{calculateAge(testData.test_request.patient_infor.dob)}</span>
                                    </div>
                                    <div className="field-inline">
                                        <label className="font-semibold">Giới tính:</label>
                                        <span className="ml-2">{getGenderDisplay(testData.test_request.patient_infor.gender)}</span>
                                    </div>
                                    <div className="field-inline">
                                        <label className="font-semibold">Chiều cao:</label>
                                        <span className="ml-2">{testData.test_request.patient_infor.height}</span>
                                    </div>
                                    <div className="field-inline">
                                        <label className="font-semibold">Cân nặng:</label>
                                        <span className="ml-2">{testData.test_request.patient_infor.weight}</span>
                                    </div>
                                    <div className="field-inline">
                                        <label className="font-semibold">Huyết áp:</label>
                                        <span className="ml-2">{testData.test_request.patient_infor.blood_pressure}</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center text-muted">
                                    Chưa có dữ liệu bệnh nhân
                                </div>
                            )}
                        </CardHeader>

                        {/* Required Tests */}
                        <div className="mb-1" style={{ minWidth: '400px' }}>
                            <div className="flex align-items-center mb-2">
                                <i className="pi pi-list mr-2 text-primary text-2xl"></i>
                                <span className="font-semibold text-2xl">Các xét nghiệm cần nhập kết quả</span>
                            </div>
                            <div style={{ overflowX: 'auto', minWidth: '100%' }}>
                                <DataTable
                                    value={testData ? testData.test_results.filter(test => {
                                        const testStatus = test.status || testData.test_request.status;
                                        return testStatus >= 1 && testStatus <= 4;
                                    }) : []}
                                    selectionMode="single"
                                    selection={selectedTest}
                                    onSelectionChange={(e) => handleTestSelection(e.value as TestList)}
                                    dataKey="test_list_name"
                                    loading={loading}
                                    emptyMessage={testData ? "Không có xét nghiệm cần thực hiện" : "Chưa có dữ liệu"}
                                    className="p-datatable-sm"
                                    showGridlines
                                    tableStyle={{ minWidth: '800px' }}
                                    scrollable={false}
                                >
                                    <Column
                                        field="test_list_name"
                                        header="Tên xét nghiệm"
                                        sortable
                                        style={{ width: '200px', minWidth: '180px' }}
                                    />
                                    <Column
                                        header="Trạng thái"
                                        style={{ width: '120px', minWidth: '100px' }}
                                        body={(rowData) => {
                                            // Get status from the correct field in API response
                                            const status = rowData.status || testData?.test_request?.status;
                                            const statusInfo = getTestListStatusDisplay(status);
                                            return (
                                                <span
                                                    className="px-2 py-1 border-round text-xs font-semibold"
                                                    style={{
                                                        backgroundColor: statusInfo.backgroundColor,
                                                        color: statusInfo.color
                                                    }}
                                                >
                                                    {statusInfo.label}
                                                </span>
                                            );
                                        }}
                                    />
                                    <Column
                                        header="Ngày chỉ định"
                                        style={{ width: '160px', minWidth: '140px' }}
                                        body={() => testData ? formatDateTime(testData.test_request.request_date) : ''}
                                    />
                                    <Column
                                        header="Ngày hẹn trả"
                                        style={{ width: '160px', minWidth: '140px' }}
                                        body={(rowData) => {
                                            const appointmentDate = rowData.near_appointment || rowData.far_appointment;
                                            return appointmentDate ? formatDateTime(appointmentDate) : 'Chưa có';
                                        }}
                                    />
                                    <Column
                                        header="Phân tích"
                                        style={{ width: '100px', minWidth: '80px' }}
                                        body={(rowData) => (
                                            <div className="flex justify-content-center">
                                                {(rowData.status || testData?.test_request?.status) === 2 && (
                                                    <Button
                                                        icon="pi pi-chart-bar"
                                                        className="p-button-text p-button-rounded p-button-success"
                                                        onClick={() => showAnalyzeDialog(rowData)}
                                                        tooltip="Phân tích mẫu"
                                                    />
                                                )}
                                            </div>
                                        )}
                                    />
                                </DataTable>
                            </div>
                        </div>

                        {/* Result Entry */}
                        <div className="flex-1 flex flex-column" style={{ minWidth: '400px', overflow: 'hidden' }}>
                            <div className="flex align-items-center mb-2">
                                <i className="pi pi-pencil mr-2 text-primary text-2xl"></i>
                                <span className="font-semibold text-2xl">Nhập kết quả xét nghiệm</span>
                            </div>
                            <div className="flex-1 flex flex-column" style={{ minHeight: 0 }}>
                                {selectedTest ? (
                                    <>
                                        <div className="flex justify-content-between align-items-center mb-3">
                                            <div></div>
                                            <Button
                                                label="Chuyển LAB vào KQ"
                                                onClick={handleCopyLabToResult}
                                                className="p-button-secondary"
                                                icon="pi pi-copy"
                                                disabled={canEditResults || (selectedTest.status || testData?.test_request?.status) === 1}
                                            />
                                        </div>
                                        <div
                                            className="flex-1"
                                            style={{
                                                overflowX: 'auto',
                                                overflowY: 'auto',
                                                minWidth: '100%',
                                                minHeight: 0
                                            }}
                                        >
                                            <DataTable
                                                value={selectedTestResults}
                                                loading={loading}
                                                emptyMessage="Không có kết quả để nhập"
                                                className="p-datatable-sm"
                                                showGridlines
                                                tableStyle={{ minWidth: '600px' }}
                                                scrollable={false}
                                            >
                                                <Column
                                                    field="lis_lab_indicator_id"
                                                    header="Chỉ số"
                                                    style={{ width: '200px', minWidth: '150px' }}
                                                />
                                                <Column
                                                    header="Kết quả"
                                                    style={{ width: '200px', minWidth: '150px' }}
                                                    body={(rowData) => (
                                                        <InputText
                                                            value={rowData.lab_indicator_value || ''}
                                                            placeholder={canEditResults ? "Nhập kết quả" : "Ấn 'Chuyển LAB vào KQ' để nhập"}
                                                            className="w-full"
                                                            disabled={!canEditResults}
                                                            onChange={(e) => {
                                                                // Handle result value change
                                                                const updatedResults = selectedTestResults.map(result =>
                                                                    result.lis_lab_indicator_id === rowData.lis_lab_indicator_id
                                                                        ? { ...result, lab_indicator_value: e.target.value }
                                                                        : result
                                                                );
                                                                setSelectedTestResults(updatedResults);
                                                            }}
                                                        />
                                                    )}
                                                />
                                                <Column
                                                    header="Kết quả LAB"
                                                    style={{ width: '200px', minWidth: '150px' }}
                                                    body={(rowData) => (
                                                        <span className="text-muted">
                                                            {rowData.device_lab_indicator_value || 'Chưa có'}
                                                        </span>
                                                    )}
                                                />
                                            </DataTable>
                                        </div>
                                        <div className="flex justify-content-end mt-3" style={{ flexShrink: 0 }}>
                                            <Button
                                                label="Đã thực hiện"
                                                onClick={handleSaveResults}
                                                loading={loading || saving}
                                                icon="pi pi-check"
                                                disabled={!canEditResults}
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <div className="flex align-items-center justify-content-center h-full">
                                        <Message
                                            severity="info"
                                            text="Vui lòng chọn một xét nghiệm từ danh sách để nhập kết quả"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </SplitterPanel>

                <SplitterPanel
                    className="flex align-items-start justify-content-center p-3"
                    size={50}
                    minSize={25}
                    style={{ minWidth: '300px' }}
                >
                    <div
                        className="w-full right-panel-container"
                        style={{
                            minWidth: '300px',
                            overflow: 'hidden'
                        }}
                    >
                        {/* Appointment and Entry Information */}
                        <CardHeader title="Thông Tin Hẹn & Nhập Liệu">
                            {testData ? (
                                <div className="flex flex-wrap gap-4 align-items-center">
                                    <div className="field-inline">
                                        <label className="font-semibold">Hẹn gần:</label>
                                        <span className="ml-2">
                                            {testData.test_results.some(test => test.near_appointment)
                                                ? formatDateTime(testData.test_results.find(test => test.near_appointment)?.near_appointment || '')
                                                : 'Chưa có'
                                            }
                                        </span>
                                    </div>
                                    <div className="field-inline">
                                        <label className="font-semibold">Hẹn xa:</label>
                                        <span className="ml-2">
                                            {testData.test_results.some(test => test.far_appointment)
                                                ? formatDateTime(testData.test_results.find(test => test.far_appointment)?.far_appointment || '')
                                                : 'Chưa có'
                                            }
                                        </span>
                                    </div>
                                    <div className="field-inline">
                                        <label className="font-semibold">Người nhập kết quả:</label>
                                        <span className="ml-2">
                                            {(() => {
                                                const enteredBy = testData.test_results
                                                    .flatMap(test => test.results)
                                                    .find(result => result.entered_by)?.entered_by;

                                                if (enteredBy && typeof enteredBy === 'object') {
                                                    return enteredBy.name || enteredBy.username || 'Chưa có';
                                                }
                                                return enteredBy || 'Chưa có';
                                            })()}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center text-muted">
                                    Chưa có dữ liệu
                                </div>
                            )}
                        </CardHeader>

                        {/* Test Results Display */}
                        <div className="h-full flex flex-column">
                            <div className="flex align-items-center mb-2">
                                <i className="pi pi-chart-line mr-2 text-primary text-2xl"></i>
                                <span className="font-semibold text-2xl">Kết quả xét nghiệm</span>
                            </div>
                            <div className="h-full" style={{ overflowX: 'auto', minWidth: '100%' }}>
                                <ExpandTable
                                    data={testData ? testData.test_results
                                        .filter(test => {
                                            const testStatus = test.status || testData.test_request.status;
                                            return testStatus >= 5;
                                        })
                                        .flatMap(test =>
                                            test.results.map(result => ({
                                                test_name: test.test_list_name,
                                                indicator: result.lis_lab_indicator_id,
                                                result_value: result.lab_indicator_value || '',
                                                lab_result_value: result.device_lab_indicator_value || '',
                                                normal_range: result.ranges?.normal_values || 'N/A',
                                                entered_date: result.updated_at ? formatDateTime(result.updated_at) : '',
                                                entered_by: result.entered_by && typeof result.entered_by === 'object'
                                                    ? result.entered_by.name || result.entered_by.username || ''
                                                    : result.entered_by || '',
                                                reviewed_by: result.reviewed_by && typeof result.reviewed_by === 'object'
                                                    ? result.reviewed_by.name || result.reviewed_by.username || ''
                                                    : result.reviewed_by || ''
                                            }))
                                        ) : []}
                                    columns={[
                                        {
                                            field: 'indicator',
                                            header: 'Chỉ số',
                                            width: '150px',
                                            headerStyle: { minWidth: '120px' }
                                        },
                                        {
                                            field: 'result_value',
                                            header: 'Kết quả',
                                            width: '120px',
                                            headerStyle: { minWidth: '100px' },
                                            bodyStyle: { backgroundColor: '#C8E6C959' },
                                            bodyTemplate: (rowData) => {
                                                const isOutOfRange = checkOutOfRange(rowData.result_value, rowData.normal_range);
                                                return (
                                                    <span
                                                        className={rowData.result_value ? 'font-bold' : 'text-muted'}
                                                        style={{
                                                            color: isOutOfRange ? 'red' : 'inherit',
                                                            backgroundColor: '#C8E6C959',
                                                            padding: '4px'
                                                        }}
                                                    >
                                                        {rowData.result_value || 'Chưa có'}
                                                    </span>
                                                );
                                            }
                                        },
                                        {
                                            field: 'lab_result_value',
                                            header: 'Kết quả LAB',
                                            width: '120px',
                                            headerStyle: { minWidth: '100px' },
                                            bodyTemplate: (rowData) => (
                                                <span className={rowData.lab_result_value ? 'font-bold' : 'text-muted'}>
                                                    {rowData.lab_result_value || 'Chưa có'}
                                                </span>
                                            )
                                        },
                                        {
                                            field: 'normal_range',
                                            header: 'Giá trị BT',
                                            width: '140px',
                                            headerStyle: { minWidth: '120px' }
                                        },
                                        {
                                            field: 'entered_by',
                                            header: 'Người nhập',
                                            width: '100px',
                                            headerStyle: { minWidth: '80px' }
                                        },
                                        {
                                            field: 'entered_date',
                                            header: 'Thời gian nhập',
                                            width: '130px',
                                            headerStyle: { minWidth: '110px' }
                                        },
                                        {
                                            field: 'reviewed_by',
                                            header: 'Người duyệt',
                                            width: '100px',
                                            headerStyle: { minWidth: '80px' }
                                        }
                                    ]}
                                    groupField="test_name"
                                    loading={loading}
                                    emptyMessage={testData ? "Không có kết quả xét nghiệm" : "Chưa có dữ liệu"}
                                    tableStyle={{ minWidth: '960px' }}
                                />
                            </div>
                        </div>
                    </div>
                </SplitterPanel>
            </Splitter>

            {/* Analyze Dialog */}
            <Dialog
                visible={analyzeDialogVisible}
                style={{ width: '500px' }}
                header="Phân tích mẫu"
                modal
                onHide={hideAnalyzeDialog}
                footer={
                    <div className="flex justify-content-end gap-2">
                        <Button
                            label="Quay lại"
                            icon="pi pi-arrow-left"
                            className="p-button-text"
                            onClick={hideAnalyzeDialog}
                        />
                        <Button
                            label="Phân tích"
                            icon="pi pi-flask"
                            className="p-button-primary"
                            onClick={handleAnalyzeSample}
                            loading={loadingDevices}
                            disabled={selectedDevices.length === 0}
                        />
                    </div>
                }
            >
                {selectedTestForAnalysis && testData && (
                    <div className="grid">
                        <div className="col-12">
                            <div className="flex flex-column gap-3">
                                <div className="p-field mb-4">
                                    <h3 className="mb-2">Thông tin mẫu</h3>
                                    <div className="flex justify-content-between mb-2">
                                        <span className="font-bold">Mã mẫu:</span>
                                        <span>{testData.test_request.sample_code || 'N/A'}</span>
                                    </div>
                                    <div className="flex justify-content-between mb-2">
                                        <span className="font-bold">Xét nghiệm:</span>
                                        <span>{selectedTestForAnalysis.test_list_name || 'N/A'}</span>
                                    </div>
                                </div>

                                <div className="p-field">
                                    <label htmlFor="devices" className="font-bold block mb-2">Chọn thiết bị xét nghiệm</label>
                                    {loadingDevices ? (
                                        <div className="flex align-items-center justify-content-center">
                                            <i className="pi pi-spin pi-spinner" style={{ fontSize: '2rem' }}></i>
                                            <span className="ml-2">Đang tải thiết bị...</span>
                                        </div>
                                    ) : availableDevices.length > 0 ? (
                                        <MultiSelect
                                            id="devices"
                                            value={selectedDevices}
                                            options={availableDevices}
                                            onChange={(e) => setSelectedDevices(e.value)}
                                            optionLabel="device_name"
                                            optionValue="_id"
                                            display="chip"
                                            placeholder="Chọn thiết bị xét nghiệm"
                                            className="w-full"
                                            filter
                                            itemTemplate={(device) => (
                                                <div className="flex align-items-center gap-2">
                                                    <span>{device.device_name}</span>
                                                    <span className="text-sm text-500">({device.device_code})</span>
                                                </div>
                                            )}
                                        />
                                    ) : (
                                        <div className="p-message p-message-info">
                                            <div className="p-message-wrapper">
                                                <span className="p-message-icon pi pi-info-circle"></span>
                                                <span className="p-message-text">Không có thiết bị xét nghiệm phù hợp với loại mẫu này</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </Dialog>
        </div>

    );
};

export default TestResultPage;
