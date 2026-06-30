'use client';

import React from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Checkbox } from 'primereact/checkbox';
import { format } from 'date-fns';
import { api } from '../../../modules/admin/api/api';
import { showSuccess, showWarn, showError } from '@/modules/admin/api/globalToast';
import { TestRequestTestListStatusColors } from '../../../enums/test-request-test-list.enum';
import ExpandTable from '@/layout/components/ExpandTable';
import CardHeader from '@/layout/components/CardHeader';
import PatientInfo from './patient-info';
import DiagnosticInfo from './diagnostic-info';
import { TestRequestDetails, FlattenedSample } from './type';

interface TestListDetailProps {
    testRequestDetails: TestRequestDetails | null;
    detailsLoading: boolean;
    selectedRow: FlattenedSample | null;
    onRefreshTestRequestDetails: (sampleCode: string) => void;
    mode?: 'normal' | 'approved'; // Thêm prop mode
}

const TestListDetail: React.FC<TestListDetailProps> = ({
    testRequestDetails,
    detailsLoading,
    selectedRow,
    onRefreshTestRequestDetails,
    mode = 'normal' // Default là normal
}) => {
    if (!testRequestDetails) {
        return (
            <div
                className="h-full"
                style={{
                    overflow: 'auto',
                    padding: '0',
                    minWidth: '300px'
                }}
            >
                {/* Tiêu đề Thông tin chi tiết xét nghiệm */}
                <div className="flex align-items-center mb-3 p-3 pb-0">
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <div className="pi pi-flask" style={{ fontSize: "2rem" }}></div>
                        <span style={{ fontSize: "2rem", fontWeight: "600", color: "black" }}>Thông tin chi tiết xét nghiệm</span>
                    </div>
                </div>

                <div className="detail-panel">
                    <div className="flex align-items-center justify-content-center h-full">
                        <p>Chọn một hàng để xem chi tiết chỉ định</p>
                    </div>
                </div>
            </div>
        );
    }

    if (detailsLoading) {
        return (
            <div
                className="h-full"
                style={{
                    overflow: 'auto',
                    padding: '0',
                    minWidth: '300px'
                }}
            >
                {/* Tiêu đề Thông tin chi tiết xét nghiệm */}
                <div className="flex align-items-center mb-3 p-3 pb-0">
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <div className="pi pi-flask" style={{ fontSize: "2rem" }}></div>
                        <span style={{ fontSize: "2rem", fontWeight: "600", color: "black" }}>Thông tin chi tiết xét nghiệm</span>
                    </div>
                </div>

                <div className="detail-panel">
                    <div className="flex align-items-center justify-content-center h-full">
                        <i className="pi pi-spin pi-spinner" style={{ fontSize: '2rem' }}></i>
                    </div>
                </div>
            </div>
        );
    }

    const { test_request, test_results } = testRequestDetails;

    // Helper function to get status label
    const getStatusLabel = (statusValue: number) => {
        return TestRequestTestListStatusColors[statusValue as keyof typeof TestRequestTestListStatusColors]?.text || 'Không xác định';
    };

    // Prepare data for test results with entered values (only status 5 and 6)
    const completedTestResults = test_results
        .filter(testResult => testResult.status === 5 || testResult.status === 6) // Only show checked and approved results
        .flatMap(testResult =>
            testResult.results
                .filter(result => result.lab_indicator_value != null) // Only show results with values
                .map(result => ({
                    test_list_name: testResult.test_list_name,
                    indicator_id: result.lis_lab_indicator_id,
                    indicator_value: result.lab_indicator_value || result.device_lab_indicator_value || 'Chưa nhập',
                    normal_values: result.ranges?.normal_values || 'N/A',
                    unit: result.unit,
                    order: result.order,
                    entered_by: result.entered_by ?
                        (typeof result.entered_by === 'object' && result.entered_by.username ? result.entered_by.username : 'Chưa có') :
                        'Chưa có',
                    reviewed_by: result.reviewed_by ?
                        (typeof result.reviewed_by === 'object' && result.reviewed_by.username ? result.reviewed_by.username : 'Chưa có') :
                        'Chưa có'
                }))
        ).sort((a, b) => a.order - b.order);

    // Prepare data for pending test lists (status 1, 2, 3, 4)
    const pendingTestLists = test_results
        .filter(testResult => testResult.status >= 1 && testResult.status <= 4)
        .map(testResult => ({
            test_list_name: testResult.test_list_name,
            status: testResult.status,
            status_text: getStatusLabel(testResult.status),
            indicators_count: testResult.results.length,
            pending_indicators: testResult.results.filter(result => result.lab_indicator_value == null).length,
            request_date: test_request.request_date // Thêm thời gian chỉ định
        }));

    // Function to prepare test results data for ExpandTable (only status 5 and 6)
    const prepareTestResultsForTable = () => {
        return test_results
            .filter(testResult => testResult.status === 5 || testResult.status === 6) // Only show checked and approved results
            .flatMap(testResult => {
                const completedResults = testResult.results.filter(result =>
                    result.lab_indicator_value != null || result.device_lab_indicator_value != null
                );

                return testResult.results.map(result => ({
                    test_list_name: testResult.test_list_name,
                    status: testResult.status,
                    completed_count: completedResults.length,
                    total_count: testResult.results.length,
                    test_result_id: testResult.test_result_id,
                    indicator_id: result.lis_lab_indicator_id,
                    indicator_value: result.lab_indicator_value || result.device_lab_indicator_value,
                    lab_indicator_value: result.lab_indicator_value, // Lab-entered value only
                    device_value: result.device_lab_indicator_value,
                    normal_values: result.ranges?.normal_values || 'N/A',
                    unit: result.unit,
                    order: result.order,
                    range_age: result.range_age,
                    entered_by: result.entered_by ?
                        (typeof result.entered_by === 'object' && result.entered_by.username ? result.entered_by.username : 'Chưa có') :
                        'Chưa có',
                    reviewed_by: result.reviewed_by ?
                        (typeof result.reviewed_by === 'object' && result.reviewed_by.username ? result.reviewed_by.username : 'Chưa có') :
                        'Chưa có',
                    created_at: result.created_at,
                    updated_at: result.updated_at,
                    has_value: result.lab_indicator_value != null || result.device_lab_indicator_value != null,
                    is_approved: (result as any).status || false // Check if indicator is approved
                }));
            }).sort((a, b) => a.order - b.order);
    };

    // Function to handle lab indicator approval
    const handleApprovalChange = async (rowData: any, isApproved: boolean) => {
        if (!rowData.test_result_id) {
            showError('Không tìm thấy ID kết quả xét nghiệm', 'Lỗi', { life: 3000 });
            return;
        }

        try {
            const payload = [{
                lis_lab_indicator_id: rowData.indicator_id,
                lab_indicator_value: rowData.indicator_value || '',
                status: isApproved
            }];

            await api.put(`/test-results/${rowData.test_result_id}/update-lab-indicators`, payload);

            showSuccess(`${isApproved ? 'Duyệt' : 'Hủy duyệt'} chỉ số thành công`, 'Thành công', { life: 3000 });

            // Refresh data
            onRefreshTestRequestDetails(selectedRow?.sample_code || '');
        } catch (error) {
            console.error('Error updating lab indicator:', error);
        }
    };

    // Function to check if value is within normal range
    const isValueNormal = (value: any, normalRange: string) => {
        if (!value || !normalRange || value === 'Chưa nhập' || normalRange === 'N/A') return true;

        const numericValue = parseFloat(value);
        if (isNaN(numericValue)) return true; // Non-numeric values are considered normal

        const range = normalRange.toString().trim();

        // Handle different range formats
        if (range.includes('-')) {
            // Format: "10-20" or "10.5-20.5"
            const parts = range.split('-');
            if (parts.length === 2) {
                const min = parseFloat(parts[0]);
                const max = parseFloat(parts[1]);
                if (!isNaN(min) && !isNaN(max)) {
                    return numericValue >= min && numericValue <= max;
                }
            }
        } else if (range.startsWith('<')) {
            // Format: "<5" or "< 5"
            const maxValue = parseFloat(range.substring(1).trim());
            if (!isNaN(maxValue)) {
                return numericValue < maxValue;
            }
        } else if (range.startsWith('>')) {
            // Format: ">100" or "> 100"
            const minValue = parseFloat(range.substring(1).trim());
            if (!isNaN(minValue)) {
                return numericValue > minValue;
            }
        } else if (range.includes('±')) {
            // Format: "100±10"
            const parts = range.split('±');
            if (parts.length === 2) {
                const center = parseFloat(parts[0]);
                const tolerance = parseFloat(parts[1]);
                if (!isNaN(center) && !isNaN(tolerance)) {
                    return numericValue >= (center - tolerance) && numericValue <= (center + tolerance);
                }
            }
        }

        // If can't parse the range, consider it normal
        return true;
    };

    // Function to get test result columns configuration
    const getTestResultColumns = () => {
        return [
            {
                field: 'indicator_id',
                header: 'Chỉ số xét nghiệm',
                sortable: false,
                width: '180px',
                bodyTemplate: (rowData: any) => (
                    <div className="flex flex-column">
                        <span className="font-semibold">{rowData.indicator_id}</span>
                        <span className="text-xs text-600">{rowData.range_age}</span>
                    </div>
                )
            },
            {
                field: 'indicator_value',
                header: 'Kết quả',
                sortable: false,
                width: '100px',
                style: { backgroundColor: '#C8E6C959' },
                bodyTemplate: (rowData: any) => {
                    // Display lab_indicator_value (manually entered value)
                    const manualValue = rowData.lab_indicator_value;
                    const hasManualValue = manualValue != null && manualValue !== '' && manualValue !== 'Chưa nhập';
                    const isNormal = isValueNormal(manualValue, rowData.normal_values || 'N/A');

                    return (
                        <div className="flex flex-column">
                            <span className={`font-semibold ${!hasManualValue ? 'text-gray-400' :
                                !isNormal ? 'text-red-600' : 'text-green-600'
                                }`}>
                                {manualValue || 'Chưa nhập'}
                            </span>
                        </div>
                    );
                }
            },
            {
                field: 'lab_indicator_value',
                header: 'Kết quả LAB',
                sortable: false,
                width: '100px',
                style: { backgroundColor: '#E3F2FD59' },
                bodyTemplate: (rowData: any) => {
                    // Get the device lab indicator value (LAB result from device)
                    const labValue = rowData.device_value; // This is the device LAB value
                    const hasLabValue = labValue != null && labValue !== '' && labValue !== 'Chưa nhập';
                    const isNormal = isValueNormal(labValue, rowData.normal_values || 'N/A');

                    return (
                        <div className="flex flex-column">
                            <span className={`font-semibold ${!hasLabValue ? 'text-gray-400' :
                                !isNormal ? 'text-red-600' : 'text-blue-600'
                                }`}>
                                {labValue || 'Chưa nhập'}
                            </span>
                        </div>
                    );
                }
            },
            {
                field: 'normal_values',
                header: 'Giá trị bình thường',
                sortable: false,
                width: '130px'
            },
            {
                field: 'unit',
                header: 'Đơn vị',
                sortable: false,
                width: '70px'
            },
            {
                field: 'entered_by',
                header: 'Người nhập',
                sortable: false,
                width: '100px',
                bodyTemplate: (rowData: any) => (
                    <div className="flex flex-column">
                        <span className="text-sm">{rowData.entered_by}</span>
                        {rowData.created_at && (
                            <span className="text-xs text-600">
                                {format(new Date(rowData.created_at), 'dd/MM/yy HH:mm')}
                            </span>
                        )}
                    </div>
                )
            },
            {
                field: 'is_approved',
                header: 'Duyệt',
                sortable: false,
                width: '80px',
                bodyTemplate: (rowData: any) => (
                    <div className="flex justify-content-center">
                        <Checkbox
                            checked={rowData.is_approved || false}
                            onChange={(e) => mode === 'approved' ? handleApprovalChange(rowData, Boolean(e.checked)) : undefined}
                            disabled={mode !== 'approved' || !rowData.has_value || !rowData.test_result_id}
                            title={mode === 'approved' ?
                                (rowData.is_approved ? 'Đã duyệt - Click để hủy duyệt' : 'Chưa duyệt - Click để duyệt') :
                                (rowData.is_approved ? 'Đã duyệt' : 'Chưa duyệt')
                            }
                        />
                    </div>
                )
            },
            {
                field: 'reviewed_by',
                header: 'Người duyệt',
                sortable: false,
                width: '100px',
                bodyTemplate: (rowData: any) => (
                    <div className="flex flex-column">
                        <span className="text-sm">{rowData.reviewed_by}</span>
                        {rowData.updated_at && (
                            <span className="text-xs text-600">
                                {format(new Date(rowData.updated_at), 'dd/MM/yy HH:mm')}
                            </span>
                        )}
                    </div>
                )
            }
        ];
    };

    // Function to handle approve all indicators in a test list
    const handleApproveAllTestList = async (testListName: string, shouldApprove: boolean) => {
        const testResultsData = prepareTestResultsForTable();
        const testListIndicators = testResultsData.filter(item =>
            item.test_list_name === testListName &&
            item.has_value &&
            item.test_result_id &&
            item.test_result_id !== null
        );

        if (testListIndicators.length === 0) {
            showWarn('Không có chỉ số nào để duyệt trong xét nghiệm này', 'Cảnh báo', { life: 3000 });
            return;
        }

        try {
            // Group by test_result_id
            const groupedByTestResult: { [testResultId: string]: any[] } = {};

            testListIndicators.forEach(indicator => {
                const testResultId = indicator.test_result_id;
                if (testResultId && testResultId !== null) {
                    if (!groupedByTestResult[testResultId]) {
                        groupedByTestResult[testResultId] = [];
                    }

                    groupedByTestResult[testResultId].push({
                        lis_lab_indicator_id: indicator.indicator_id,
                        lab_indicator_value: indicator.indicator_value || '',
                        status: shouldApprove
                    });
                }
            });

            // Submit all groups
            const promises = Object.entries(groupedByTestResult).map(([testResultId, indicators]) =>
                api.put(`/test-results/${testResultId}/update-lab-indicators`, indicators)
            );

            await Promise.all(promises);

            showSuccess(`${shouldApprove ? 'Duyệt' : 'Hủy duyệt'} toàn bộ ${testListIndicators.length} chỉ số thành công`, 'Thành công', { life: 3000 });

            // Refresh data
            onRefreshTestRequestDetails(selectedRow?.sample_code || '');
        } catch (error) {
            console.error('Error approving all indicators:', error);
        }
    };

    // Function to check if all indicators in a test list are approved
    const isAllTestListApproved = (testListName: string) => {
        const testResultsData = prepareTestResultsForTable();
        const testListIndicators = testResultsData.filter(item =>
            item.test_list_name === testListName &&
            item.has_value &&
            item.test_result_id &&
            item.test_result_id !== null
        );

        return testListIndicators.length > 0 && testListIndicators.every(indicator => indicator.is_approved);
    };

    return (
        <div
            className="h-full"
            style={{
                overflow: 'auto',
                padding: '0',
                minWidth: '300px'
            }}
        >
            {/* Tiêu đề Thông tin chi tiết xét nghiệm */}
            <div className="flex align-items-center mb-3 p-3 pb-0">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div className="pi pi-flask" style={{ fontSize: "2rem" }}></div>
                    <span style={{ fontSize: "2rem", fontWeight: "600", color: "black" }}>Thông tin chi tiết xét nghiệm</span>
                </div>
            </div>

            <div className="detail-panel">
                <div className="flex flex-column gap-2 p-2" style={{ minHeight: '100%' }}>
                    {/* Patient Information and Diagnostic Information - Side by Side */}
                    <div className="grid" style={{ margin: 0 }}>
                        <PatientInfo testRequestDetails={testRequestDetails} />
                        <DiagnosticInfo testRequestDetails={testRequestDetails} />
                    </div>

                    {/* Test Results */}
                    <div className="mb-3">
                        <div className="flex align-items-center gap-2 mb-2">
                            <i className="pi pi-chart-line text-900" style={{ fontSize: '1rem' }}></i>
                            <h4 className="m-0 text-900" style={{ fontSize: '1rem' }}>Kết quả xét nghiệm</h4>
                        </div>
                        <div style={{ maxHeight: '400px', overflow: 'auto' }}>
                            <ExpandTable
                                data={prepareTestResultsForTable()}
                                columns={getTestResultColumns()}
                                groupField="test_list_name"
                                loading={false}
                                emptyMessage="Không có kết quả xét nghiệm"
                                className="p-datatable-sm"
                                tableStyle={{ fontSize: '0.875rem', minWidth: '960px' }}
                                headerTemplate={(data) => (
                                    <div className="flex align-items-center gap-2 w-full">
                                        <span className="font-bold text-primary">{data.test_list_name}</span>
                                        {mode === 'approved' && (
                                            <Checkbox
                                                checked={isAllTestListApproved(data.test_list_name)}
                                                onChange={(e) => handleApproveAllTestList(data.test_list_name, e.checked || false)}
                                                title={isAllTestListApproved(data.test_list_name) ? 'Hủy duyệt toàn bộ chỉ số' : 'Duyệt toàn bộ chỉ số'}
                                            />
                                        )}
                                    </div>
                                )}
                            />
                        </div>
                    </div>

                    {/* Pending Test Lists */}
                    {pendingTestLists.length > 0 && (
                        <div className="mb-3">
                            <div className="flex align-items-center gap-2 mb-2">
                                <i className="pi pi-clock text-orange-500" style={{ fontSize: '1rem' }}></i>
                                <h4 className="m-0 text-orange-500" style={{ fontSize: '1rem' }}>Danh sách xét nghiệm chưa nhập kết quả</h4>
                            </div>
                            <div style={{ maxHeight: '300px', overflow: 'auto' }}>
                                <DataTable
                                    value={pendingTestLists}
                                    className="p-datatable-sm"
                                    tableStyle={{ fontSize: '0.875rem' }}
                                    emptyMessage="Không có xét nghiệm chờ nhập kết quả"
                                    showGridlines
                                >
                                    <Column field="test_list_name" header="Tên xét nghiệm" style={{ width: '250px' }} />
                                    <Column field="status_text" header="Trạng thái" style={{ width: '120px' }} />
                                    <Column
                                        field="request_date"
                                        header="Thời gian chỉ định"
                                        style={{ width: '150px' }}
                                        body={(rowData) => rowData.request_date ? format(new Date(rowData.request_date), 'dd/MM/yyyy HH:mm') : 'N/A'}
                                    />
                                </DataTable>
                            </div>
                        </div>
                    )}

                    {/* Show message if no data */}
                    {completedTestResults.length === 0 && pendingTestLists.length === 0 && (
                        <CardHeader title="Thông báo" headerStyle={{ fontSize: '1rem', padding: '8px' }}>
                            <div className="flex align-items-center justify-content-center p-3">
                                <span>Chưa có dữ liệu xét nghiệm</span>
                            </div>
                        </CardHeader>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TestListDetail;
