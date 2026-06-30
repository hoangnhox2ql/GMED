'use client';

import React, { useState, useEffect } from 'react';
import { BreadCrumb } from 'primereact/breadcrumb';
import { Splitter, SplitterPanel } from 'primereact/splitter';
import { format } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import PrintBarcodeDialog from '../test_list/print-barcode';
import TestListTable from '../test_list/test-list-table';
import TestListDetail from '../test_list/test-list-detail';
import {
    fetchSamples as apiFetchSamples,
    fetchTestRequestDetails as apiFetchTestRequestDetails,
    cancelSample,
    recordSample as apiRecordSample,
    updateAppointment as apiUpdateAppointment,
    exportTestRequest,
    downloadExportedFile,
    SampleFilters,
    SampleActionPayload
} from '../../api/sample/SampleApi';
import {
    PatientInfo as PatientInfoType,
    FlattenedSample,
    TestRequestDetails
} from '../test_list/type';
import { showSuccess, showInfo, showWarn, showError } from '@/modules/admin/api/globalToast';

const ApprovedPage = () => {
    const queryClient = useQueryClient();
    const [rowsPerPage, setRowsPerPage] = useState<number>(10);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [selectedRow, setSelectedRow] = useState<FlattenedSample | null>(null);
    const [dialogVisible, setDialogVisible] = useState<boolean>(false);

    // State cho dialog in mã vạch
    const [printDialogVisible, setPrintDialogVisible] = useState<boolean>(false);
    const [selectedSampleForPrint, setSelectedSampleForPrint] = useState<FlattenedSample | null>(null);

    // Filter states
    const [searchValue, setSearchValue] = useState('');
    const [tempFilters, setTempFilters] = useState<SampleFilters>({
        start_date: '',
        end_date: '',
        sort: '-created_at',
        search: '',
        sample_code: '',
        patient_code: '',
        canceled: false
    });

    const [appliedFilters, setAppliedFilters] = useState<SampleFilters>({
        start_date: '',
        end_date: '',
        sort: '-created_at',
        search: '',
        sample_code: '',
        patient_code: '',
        canceled: false
    });

    // Breadcrumb configuration - Updated for approved page
    const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
    const breadcrumbItems = [
        { label: 'Quản lý chỉ định xét nghiệm' },
        { label: 'Danh sách kết quả đã duyệt', to: '/approved' }
    ];

    const {
        data: samplesData,
        isLoading: samplesIsLoading,
        isFetching: samplesIsFetching,
        refetch: refetchSamples,
        error: samplesError
    } = useQuery({
        queryKey: queryKeys.samples.list({ page: currentPage, rows: rowsPerPage, ...appliedFilters }),
        queryFn: () => apiFetchSamples(currentPage, rowsPerPage, appliedFilters),
        placeholderData: (prev) => prev
    });

    const samples = samplesData?.data ?? [];
    const totalRecords = samplesData?.total ?? 0;
    const loading = samplesIsLoading || samplesIsFetching;

    useEffect(() => {
        if (samplesError) {
            console.error('Error fetching samples:', samplesError);
        }
    }, [samplesError]);

    const handlePageChange = (event: any) => {
        const newPage = Math.floor(event.first / event.rows) + 1;
        setCurrentPage(newPage);
        setRowsPerPage(event.rows);
    };

    const handleSearch = () => {
        console.log('Filter data before applying:', tempFilters);

        setCurrentPage(1);

        const newAppliedFilters = { ...tempFilters };
        newAppliedFilters.search = searchValue;

        setAppliedFilters(newAppliedFilters);
        refetchSamples();
    };

    const handleFilterChange = (name: string, value: any) => {
        console.log(`Filter change triggered for ${name} with value:`, value);
        setTempFilters(prev => {
            const newFilters = {
                ...prev,
                [name]: value
            };
            console.log('Updated tempFilters:', newFilters);
            return newFilters;
        });
    };

    const handleResetFilters = () => {
        setSearchValue('');

        const resetFilters = {
            start_date: '',
            end_date: '',
            sort: '-created_at',
            search: '',
            sample_code: '',
            patient_code: '',
            canceled: false
        };

        setTempFilters(resetFilters);
        setAppliedFilters(resetFilters);
        setCurrentPage(1);
        setTimeout(() => refetchSamples(), 0);

        showSuccess('Bộ lọc đã được đặt lại', 'Đặt lại bộ lọc', { life: 3000 });
    };

    const handleRefreshData = () => {
        queryClient.invalidateQueries({ queryKey: queryKeys.samples.all });
    };

    const hideDialog = () => {
        setDialogVisible(false);
        setSelectedRow(null);
    };

    const handleView = (sample: FlattenedSample) => {
        setSelectedRow(sample);
        setDialogVisible(true);
    };

    const {
        data: detailsData,
        isLoading: detailsIsLoading,
        isFetching: detailsIsFetching,
        refetch: refetchTestRequestDetails,
        error: detailsError
    } = useQuery({
        queryKey: queryKeys.samples.detail(selectedRow?.sample_code ?? ''),
        queryFn: () => apiFetchTestRequestDetails(selectedRow!.sample_code),
        enabled: !!selectedRow?.sample_code,
        placeholderData: (prev) => prev
    });

    const testRequestDetails = detailsData ?? null;
    const detailsLoading = detailsIsLoading || detailsIsFetching;

    useEffect(() => {
        if (detailsError) {
            console.error('Error fetching test request details:', detailsError);
        }
    }, [detailsError]);

    const handleRowClick = (sample: FlattenedSample | null) => {
        // Kiểm tra nếu sample không null trước khi xử lý
        if (sample) {
            setSelectedRow(sample);
        } else {
        }
    };

    const handleEdit = (sample: FlattenedSample) => {
        console.log('Edit sample:', sample);
        // Implement edit logic
    };

    const handleRecordSample = (sample: FlattenedSample) => {
        recordSample(sample.sample_id, sample.test_request_id);
    };

    const handleCancelSample = async (sample: FlattenedSample) => {
        try {
            const payload = {
                sample_id: sample.sample_id,
                test_list_id: sample.test_list_id,
                test_request_id: sample.test_request_id
            };

            await cancelSample(payload);

            showSuccess('Hủy xét nghiệm thành công', 'Thành công', { life: 3000 });

            // Refresh data
            queryClient.invalidateQueries({ queryKey: queryKeys.samples.all });
        } catch (error) {
            console.error('Error canceling test list:', error);
        }
    };

    const handleExport = async (sample: FlattenedSample) => {
        try {
            showInfo('Đang tạo file DOC...', 'Đang xử lý', { life: 3000 });

            const blob = await exportTestRequest(sample.test_request_id);
            await downloadExportedFile(blob, sample.sample_code);

            showSuccess('Tải xuống báo cáo thành công', 'Thành công', { life: 3000 });
        } catch (error) {
            console.error('Error exporting sample:', error);
        }
    };

    // Xử lý in barcode
    const handlePrintBarcode = (rowData: FlattenedSample): void => {
        setSelectedSampleForPrint(rowData);
        setPrintDialogVisible(true);
    };

    // Hàm đóng dialog in mã vạch
    const closePrintDialog = (): void => {
        setPrintDialogVisible(false);
        setSelectedSampleForPrint(null);
    };

    // Format insurance information
    const formatInsuranceInfo = (insuranceInfo: string) => {
        if (!insuranceInfo) return 'Không có';

        const parts = insuranceInfo.split(' - ');
        if (parts.length !== 3) return insuranceInfo;

        const [number, startDate, endDate] = parts;

        return (
            <div className="flex flex-column">
                <div>Số: {number}</div>
                <div>Từ: {startDate ? format(new Date(startDate), 'dd/MM/yyyy') : 'N/A'}</div>
                <div>Đến: {endDate ? format(new Date(endDate), 'dd/MM/yyyy') : 'N/A'}</div>
            </div>
        );
    };

    // Update appointment API call
    const updateAppointment = async (sampleId: string, testRequestId: string, appointmentData: any) => {
        try {
            await apiUpdateAppointment(sampleId, testRequestId, appointmentData);

            showSuccess('Cập nhật lịch hẹn thành công', 'Thành công', { life: 3000 });

            // Refresh data
            queryClient.invalidateQueries({ queryKey: queryKeys.samples.all });
        } catch (error) {
            console.error('Error updating appointment:', error);
        }
    };

    // Record sample API call
    const recordSample = async (sampleId: string, testRequestId: string) => {
        try {
            const payload: SampleActionPayload = {
                sample_id: sampleId,
                test_request_id: testRequestId
            };

            await apiRecordSample(payload);

            showSuccess('Ghi nhận mẫu thành công', 'Thành công', { life: 3000 });

            // Refresh data
            queryClient.invalidateQueries({ queryKey: queryKeys.samples.all });
        } catch (error) {
            console.error('Error recording sample:', error);
        }
    };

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
                
                .table-container {
                    overflow-x: auto;
                    min-width: 100%;
                }
                
                .detail-panel {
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

            <div className='card'>
                <Splitter
                    style={{ height: '80vh' }}
                    className="mb-3 custom-splitter"
                >
                    <SplitterPanel
                        size={65}
                        minSize={30}
                        style={{ minWidth: '400px' }}
                    >
                        <TestListTable
                            mode="approved"
                            samples={samples}
                            loading={loading}
                            totalRecords={totalRecords}
                            currentPage={currentPage}
                            rowsPerPage={rowsPerPage}
                            selectedRow={selectedRow}
                            searchValue={searchValue}
                            setSearchValue={setSearchValue}
                            tempFilters={tempFilters}
                            appliedFilters={appliedFilters}
                            onPageChange={handlePageChange}
                            onRowClick={handleRowClick}
                            onSearch={handleSearch}
                            onFilterChange={handleFilterChange}
                            onResetFilters={handleResetFilters}
                            onRecordSample={handleRecordSample}
                            onPrintBarcode={handlePrintBarcode}
                            onExport={handleExport}
                            onCancelSample={handleCancelSample}
                            onRefreshData={handleRefreshData}
                        />
                    </SplitterPanel>
                    <SplitterPanel
                        size={45}
                        minSize={20}
                        style={{ minWidth: '300px' }}
                    >
                        <TestListDetail
                            mode="approved"
                            testRequestDetails={testRequestDetails}
                            detailsLoading={detailsLoading}
                            selectedRow={selectedRow}
                            onRefreshTestRequestDetails={() => refetchTestRequestDetails()}
                        />
                    </SplitterPanel>
                </Splitter>

                {/* Dialog in mã vạch */}
                <PrintBarcodeDialog
                    visible={printDialogVisible}
                    selectedSample={selectedSampleForPrint}
                    onHide={closePrintDialog}
                />
            </div>
        </div>
    );
};

export default ApprovedPage;
