'use client';
import React, { useState, Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';

import { format } from 'date-fns';

import { BreadCrumb } from 'primereact/breadcrumb';
import { Card } from 'primereact/card';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Dialog } from 'primereact/dialog';
import { Accordion, AccordionTab } from 'primereact/accordion';
import { Dropdown } from 'primereact/dropdown';

import { Priority, GetTestRequest } from '@/app/api/TestRequestApi';
import { api } from '@/modules/admin/api/api';

import ManuallyTestRequestForm from '@/layout/forms/TestRequest/ManuallyTestRequestForm';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from "@/enums/permissions.enums";
import { TableHeader } from "@/modules/master-data/components/shared/TableHeader";
import { TestRequestStatus } from "@/enums/test-request.enum";
import CardHeader from '@/layout/components/CardHeader';
import { showSuccess, showInfo } from '@/modules/admin/api/globalToast';



const page = () => {
    // TanStack Query client for cache invalidation after mutations
    const queryClient = useQueryClient();

    // State for managing pagination
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [first, setFirst] = useState(0);

    // State for managing filters
    const [searchValue, setSearchValue] = useState('');
    const [tempFilters, setTempFilters] = useState({
        start_date: '',
        end_date: '',
        search: '',
        sort: '-created_at'
    });

    // Applied filters (only updated when search button is clicked)
    const [appliedFilters, setAppliedFilters] = useState({
        start_date: '',
        end_date: '',
        search: '',
        sort: '-created_at'
    });

    // State for UI interactions
    const [selectedRow, setSelectedRow] = useState<any | null>(null);
    const [dialogVisible, setDialogVisible] = useState(false);
    const [editingData, setEditingData] = useState<any | null>(null);



    // Navigation
    const router = useRouter();

    const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
    const breadcrumbItems = [
        { label: 'Quản lý chỉ định xét nghiệm', to: '/appointment' },
        { label: 'Tiếp nhận chỉ định', to: '/appointment/manual_input' }
    ];

    // List query — applied filters live in the query key; the queryFn reads the
    // current applied values and preserves the exact date formatting + payload shape.
    const { data, isLoading, isFetching, refetch, error } = useQuery({
        queryKey: queryKeys.testRequests.list({ page: currentPage, rows: rowsPerPage, ...appliedFilters }),
        queryFn: async () => {
            const formattedFilters: any = {
                ...appliedFilters,
            };

            if (appliedFilters.start_date) {
                formattedFilters.start_date = format(new Date(appliedFilters.start_date), 'yyyy-MM-dd HH:mm:ss');
            }
            if (appliedFilters.end_date) {
                formattedFilters.end_date = format(new Date(appliedFilters.end_date), 'yyyy-MM-dd HH:mm:ss');
            }

            const searchParams = {
                page: currentPage,
                limit: rowsPerPage,
                ...formattedFilters
            };

            return await GetTestRequest(searchParams);
        },
        placeholderData: (prev) => prev
    });

    const testRequests = (data && data.success ? data.data : undefined) ?? [];
    const totalRecords = (data && data.success ? data.total : undefined) ?? 0;
    const loading = isLoading || isFetching;

    // Preserve the prior error UX: the old fetch only console.error'd (no toast).
    useEffect(() => {
        if (error) {
            console.error("Error fetching test requests:", error);
        }
    }, [error]);

    // Reset to first page when appliedFilters change (excluding first load)
    useEffect(() => {
        if (appliedFilters.search || appliedFilters.start_date || appliedFilters.end_date) {
            if (currentPage !== 1) {
                setCurrentPage(1);
                setFirst(0);
            }
        }
    }, [appliedFilters.search, appliedFilters.start_date, appliedFilters.end_date]);

    const navigateToDetail = (id: string) => {
        router.push(`/appointment/${id}`);
    };

    const hideDialog = () => {
        setDialogVisible(false);
        setSelectedRow(null);
    };

    const handleSearch = () => {
        setCurrentPage(1);
        setFirst(0); // Reset first to 0 when searching
        const newAppliedFilters = {
            ...tempFilters,
            search: searchValue
        };
        setAppliedFilters(newAppliedFilters);
        // Explicit refetch covers the case where the applied filters (and thus the
        // query key) are unchanged on page 1, so the search still re-runs.
        refetch();
    };

    const handleFilterChange = (name: string, value: any) => {
        setTempFilters(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleResetFilters = () => {
        setSearchValue('');
        const resetFilters = {
            start_date: '',
            end_date: '',
            search: '',
            sort: '-created_at'
        };
        setTempFilters(resetFilters);
        setAppliedFilters(resetFilters);
        setCurrentPage(1);
        setFirst(0); // Reset first to 0 when resetting filters
        // Deferred refetch so it reads the cleared state, and re-runs even when the
        // query key is unchanged (already on page 1 with no filters).
        setTimeout(() => refetch(), 0);
        showSuccess('Bộ lọc đã được đặt lại', 'Đặt lại bộ lọc', { life: 3000 });
    };

    const handlePageChange = (event: any) => {
        const newCurrentPage = Math.floor(event.first / event.rows) + 1;
        setFirst(event.first);
        setCurrentPage(newCurrentPage);
        setRowsPerPage(event.rows);
    };



    const handlePrint = async (rowData: any) => {
        try {
            const testRequestId = rowData._id;
            const response = await api.get(`/test-requests/${testRequestId}/export`, {
                headers: {
                    'Accept': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                },
                responseType: 'blob',
            });

            if (response.status !== 200) {
                throw new Error('Failed to fetch document data');
            }

            const blob = new Blob([response.data], {
                type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            });

            const fileName = `phieu-xet-nghiem-${rowData.test_request_code || 'download'}.docx`;
            const downloadLink = document.createElement('a');
            downloadLink.href = URL.createObjectURL(blob);
            downloadLink.download = fileName;
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);

            showSuccess(`Đã tải xuống phiếu xét nghiệm: ${fileName}`, 'Thành công', { life: 3000 });
        } catch (error) {
            console.error('Error downloading test request:', error);
        }
    };

    const handleExportDoc = async (rowData: any) => {
        try {
            showInfo('Đang tạo file DOC...', 'Đang xử lý', { life: 3000 });

            const testRequestId = rowData._id;
            const response = await api.get(`/test-requests/${testRequestId}/export?format=doc`, {
                responseType: 'blob'
            });

            // Tạo URL để tải xuống file
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;

            // Tạo tên file với mã chỉ định và ngày tạo
            const fileName = `BaoCao_${rowData.test_request_code || 'download'}_${format(new Date(), 'ddMMyyyy_HHmmss')}.doc`;
            link.setAttribute('download', fileName);

            // Trigger download
            document.body.appendChild(link);
            link.click();

            // Cleanup
            link.remove();
            window.URL.revokeObjectURL(url);

            showSuccess('Tải xuống báo cáo thành công', 'Thành công', { life: 3000 });
        } catch (error) {
            console.error('Error exporting test request:', error);
        }
    };

    // Refresh data function
    const refreshData = () => {
        queryClient.invalidateQueries({ queryKey: queryKeys.testRequests.all });
        showSuccess('Danh sách đã được cập nhật', 'Làm mới dữ liệu', { life: 3000 });
    };

    // Action column template with edit, view details and print icons
    const actionTemplate = (rowData: any) => (
        <div className="flex justify-content-center gap-2">
            {rowData.status === 1 && (
                <GenericButton
                    icon="pi pi-pencil"
                    rounded
                    text
                    severity="warning"
                    onClick={() => handleEdit(rowData)}
                    permissions={[Permissions.GET_TEST_REQUEST]}
                    tooltip="Chỉnh sửa"
                />
            )}
            {/* <GenericButton
                icon="pi pi-eye"
                rounded
                text
                severity="help"
                onClick={() => navigateToDetail(rowData._id)}
                permissions={[Permissions.GET_TEST_REQUEST]}
                tooltip="Xem chi tiết"
            /> */}
            <GenericButton
                icon="pi pi-download"
                rounded
                text
                severity="success"
                onClick={() => handleExportDoc(rowData)}
                permissions={[Permissions.GET_TEST_REQUEST]}
                tooltip="Xuất kết quả DOC"
            />
        </div>
    );

    const statusBodyTemplate = (rowData: any) => {
        const getStatusStyles = (status: number) => {
            switch (status) {
                case TestRequestStatus.PROCESSING:
                    return {
                        backgroundColor: '#FFE7E7',
                        color: '#DC3545',
                        text: 'Đang xử lý'
                    };
                case TestRequestStatus.COMPLETED:
                    return {
                        backgroundColor: '#E6F7E6',
                        color: '#198754',
                        text: 'Hoàn thành'
                    };
                case TestRequestStatus.SENT:
                    return {
                        backgroundColor: '#E7F3FF',
                        color: '#0D6EFD',
                        text: 'Đã gửi'
                    };
                case TestRequestStatus.CANCELED:
                    return {
                        backgroundColor: '#FFF3CD',
                        color: '#856404',
                        text: 'Đã hủy'
                    };
                default:
                    return {
                        backgroundColor: '#EAEAEA',
                        color: '#6C757D',
                        text: 'Không xác định'
                    };
            }
        };

        const { backgroundColor, color, text } = getStatusStyles(rowData.status);

        return (
            <div className="flex justify-content-center">
                <span
                    className="status-badge"
                    style={{
                        backgroundColor: backgroundColor,
                        color: color,
                        padding: '4px 12px',
                        borderRadius: '4px',
                        fontSize: '14px',
                        fontWeight: '600'
                    }}
                >
                    {text}
                </span>
            </div>
        );
    };

    const priorityBodyTemplate = (rowData: any) => {
        const getPriorityStyles = (priority: number) => {
            switch (priority) {
                case Priority["Thường"]:
                    return {
                        backgroundColor: '#E7F3FF',
                        color: '#0D6EFD',
                        text: 'Thường'
                    };
                case Priority["Chăm sóc cấp 1"]:
                    return {
                        backgroundColor: '#FFF4E5',
                        color: '#FD7E14',
                        text: 'Chăm sóc cấp 1'
                    };
                case Priority["Cấp cứu"]:
                    return {
                        backgroundColor: '#FFE7E7',
                        color: '#DC3545',
                        text: 'Cấp cứu'
                    };
                default:
                    return {
                        backgroundColor: '#EAEAEA',
                        color: '#6C757D',
                        text: 'Không xác định'
                    };
            }
        };

        const { backgroundColor, color, text } = getPriorityStyles(rowData.priority);

        return (
            <div className="flex justify-content-center">
                <span
                    className="status-badge"
                    style={{
                        backgroundColor: backgroundColor,
                        color: color,
                        padding: '4px 12px',
                        borderRadius: '4px',
                        fontSize: '14px',
                        fontWeight: '600'
                    }}
                >
                    {text}
                </span>
            </div>
        );
    };

    const dateBodyTemplate = (rowData: any) => {
        return rowData.request_date ? format(new Date(rowData.request_date), 'dd/MM/yyyy HH:mm') : 'N/A';
    };

    const testServicesBodyTemplate = (rowData: any) => {
        if (!rowData.test_lists || !Array.isArray(rowData.test_lists) || rowData.test_lists.length === 0) {
            return <span>Không có dịch vụ</span>;
        }

        return (
            <div className="flex flex-wrap gap-1">
                {rowData.test_lists.map((test: any, index: number) => (
                    <span
                        key={index}
                        style={{
                            padding: '2px 6px',
                            backgroundColor: '#f8f9fa',
                            border: '1px solid #dee2e6',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            color: '#495057',
                            whiteSpace: 'nowrap'
                        }}
                    >
                        {typeof test === 'object' ? test.test_list_name || 'Không tên' : String(test)}
                    </span>
                ))}
            </div>
        );
    };

    const patientNameBodyTemplate = (rowData: any) => {
        return rowData.patient_infor?.patient_name || 'N/A';
    };

    const phoneNumberBodyTemplate = (rowData: any) => {
        return rowData.patient_infor?.phone || 'N/A';
    };

    const patientCodeBodyTemplate = (rowData: any) => {
        return rowData.patient_infor?.patient_code || 'N/A';
    };



    // Handle edit action
    const handleEdit = (rowData: any) => {
        // Format data for editing
        const editData: any = {
            test_request_id: rowData._id,
            test_request_code: rowData.test_request_code,
            patient_name: rowData.patient_infor?.patient_name || '',
            patient_code: rowData.patient_infor?.patient_code || '',
            gender: rowData.patient_infor?.gender || null,
            dob: rowData.patient_infor?.dob ? new Date(rowData.patient_infor.dob) : null,
            phone: rowData.patient_infor?.phone || '',
            height: rowData.patient_infor?.height || null,
            weight: rowData.patient_infor?.weight || null,
            blood_pressure: rowData.patient_infor?.blood_pressure || null,
            address: rowData.patient_infor?.address || '',

            // Insurance info
            number_insurance: '',
            start_date: null,
            end_date: null,

            // Doctor info
            doctor: rowData.doctor_infor?.doctor_name || '',
            department: rowData.doctor_infor?.department || '',
            diagnosis: rowData.doctor_infor?.diagnostic || '',
            priority: rowData.priority || 1,

            // Test lists
            test_lists: rowData.test_lists || []
        };

        // Parse insurance info if exists
        if (rowData.patient_infor?.insurance_info) {
            const insuranceInfo = rowData.patient_infor.insurance_info;
            if (typeof insuranceInfo === 'string') {
                const parts = insuranceInfo.split(' - ');
                if (parts.length === 3) {
                    editData.number_insurance = parts[0];
                    editData.start_date = parts[1] ? new Date(parts[1]) : null;
                    editData.end_date = parts[2] ? new Date(parts[2]) : null;
                }
            } else if (typeof insuranceInfo === 'object') {
                editData.number_insurance = insuranceInfo.number_insurance || '';
                editData.start_date = insuranceInfo.start_date ? new Date(insuranceInfo.start_date) : null;
                editData.end_date = insuranceInfo.end_date ? new Date(insuranceInfo.end_date) : null;
            }
        }

        setEditingData(editData);
        console.log('Edit data prepared:', editData);

        // Scroll to form section
        setTimeout(() => {
            const formElement = document.querySelector('[data-pc-section="toggleablecontent"]');
            if (formElement) {
                formElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }, 100);

        showInfo('Dữ liệu đã được tải vào form để chỉnh sửa', 'Chế độ chỉnh sửa', { life: 3000 });
    };

    const renderTestListArray = (testListArray: any[] | undefined) => {
        if (!testListArray || !Array.isArray(testListArray) || testListArray.length === 0) {
            return <p>Không có dịch vụ xét nghiệm</p>;
        }

        return (
            <ul className="m-0 pl-3">
                {testListArray.map((test: any, index: number) => (
                    <li key={index}>
                        {typeof test === 'object' ? test.test_list_name || 'Không tên' : String(test)}
                    </li>
                ))}
            </ul>
        );
    };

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

    const sortOptions = [
        { label: 'Mức ưu tiên', value: 'priority' },
        { label: 'Thời gian tạo', value: '-created_at' }
    ];

    const tableHeaderSection = () => {
        return (
            <TableHeader
                filters={[
                    {
                        key: 'search',
                        value: searchValue,
                        setValue: setSearchValue,
                        type: 'search',
                        placeholder: 'Tìm kiếm...',
                        tooltip: 'Tìm kiếm theo mã hoặc tên',
                        options: []
                    },
                    {
                        key: 'start_date',
                        value: tempFilters.start_date ? new Date(tempFilters.start_date) : undefined,
                        setValue: (value) => handleFilterChange('start_date', value),
                        options: [],
                        placeholder: 'Từ ngày',
                        type: 'calendar',
                        showTime: true,
                        dateFormat: 'dd/mm/yy',
                        hourFormat: '24'
                    },
                    {
                        key: 'end_date',
                        value: tempFilters.end_date ? new Date(tempFilters.end_date) : undefined,
                        setValue: (value) => handleFilterChange('end_date', value),
                        options: [],
                        placeholder: 'Đến ngày',
                        type: 'calendar',
                        showTime: true,
                        dateFormat: 'dd/mm/yy',
                        hourFormat: '24'
                    },
                    {
                        key: 'sort',
                        value: tempFilters.sort,
                        setValue: (value) => handleFilterChange('sort', value),
                        options: sortOptions,
                        placeholder: 'Sắp xếp theo',
                        type: 'dropdown'
                    }
                ]}
                onSearch={handleSearch}
                onReset={handleResetFilters}
            />
        );
    };

    return (
        <div className="overflow-hidden">
            <div className="w-full" style={{ maxWidth: '100%' }}>
                <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} style={{ marginBottom: '8px' }} />
                <Card>
                    <Accordion multiple activeIndex={[0, 1]} className="w-full">
                        {/* Form nhập thông tin chỉ định */}
                        <AccordionTab
                            header={
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                    <span style={{ fontSize: "1.5rem", fontWeight: "600", color: "black" }}>Tiếp nhận chỉ định xét nghiệm</span>
                                </div>
                            }
                            style={{ marginBottom: '10px' }}
                        >
                            <div style={{ padding: '0px' }}>
                                <ManuallyTestRequestForm
                                    editingData={editingData}
                                    onEditComplete={() => {
                                        setEditingData(null);
                                        refreshData();
                                    }}
                                />
                            </div>
                        </AccordionTab>

                        {/* Danh sách chỉ định */}
                        <AccordionTab
                            header={
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                    <span style={{ fontSize: "1.5rem", fontWeight: "600", color: "black" }}>Danh sách chỉ định xét nghiệm</span>
                                </div>
                            }
                        >
                            <div style={{ padding: '0px' }}>
                                {/* TableHeader section */}
                                <div className="mb-3">
                                    {tableHeaderSection()}
                                </div>

                                {/* DataTable */}
                                <DataTable
                                    value={testRequests}
                                    loading={loading}
                                    totalRecords={totalRecords}
                                    lazy
                                    paginator
                                    first={first}
                                    rows={rowsPerPage}
                                    rowsPerPageOptions={[5, 10, 20, 50, 100]}
                                    onPage={handlePageChange}
                                    emptyMessage="Không tìm thấy dữ liệu"
                                    className="p-datatable-sm"
                                    tableStyle={{ minWidth: '50rem' }}
                                    showGridlines
                                    rowHover
                                    removableSort
                                    dataKey="_id"
                                >
                                    <Column header="Thao tác" body={actionTemplate} style={{ width: '130px', textAlign: 'center' }} />
                                    <Column header="Mã BN" body={patientCodeBodyTemplate} style={{ width: '120px' }} />
                                    <Column header="Họ tên" body={patientNameBodyTemplate} style={{ width: '180px' }} />
                                    <Column field="test_request_code" header="Mã chỉ định" style={{ width: '140px' }} />
                                    <Column field="request_date" header="Ngày chỉ định" body={dateBodyTemplate} style={{ width: '150px' }} />
                                    <Column field="status" header="Trạng thái" body={statusBodyTemplate} style={{ width: '120px' }} />
                                    <Column field="priority" header="Mức ưu tiên" body={priorityBodyTemplate} style={{ width: '140px' }} />
                                    <Column header="Các xét nghiệm" body={testServicesBodyTemplate} style={{ minWidth: '200px' }} />
                                </DataTable>
                            </div>
                        </AccordionTab>
                    </Accordion>




                </Card>

            </div>
        </div>
    );
};

export default page;
