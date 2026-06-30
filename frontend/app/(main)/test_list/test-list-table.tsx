'use client';

import React, { useState } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Calendar } from 'primereact/calendar';
import { format } from 'date-fns';
import { api } from '../../../modules/admin/api/api';
import { showSuccess } from '@/modules/admin/api/globalToast';
import { TestRequestTestListStatusColors } from '../../../enums/test-request-test-list.enum';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from "@/enums/permissions.enums";
import { TableHeader } from "@/modules/master-data/components/shared/TableHeader";
import { FlattenedSample } from './type';

interface TestListTableProps {
    // Mode prop
    mode?: 'normal' | 'approved';

    // Data props
    samples: FlattenedSample[];
    loading: boolean;
    totalRecords: number;
    currentPage: number;
    rowsPerPage: number;
    selectedRow: FlattenedSample | null;

    // Filter props
    searchValue: string;
    setSearchValue: (value: string) => void;
    tempFilters: any;
    appliedFilters: any;

    // Event handlers
    onPageChange: (event: any) => void;
    onRowClick: (sample: FlattenedSample | null) => void;
    onSearch: () => void;
    onFilterChange: (name: string, value: any) => void;
    onResetFilters: () => void;
    onRecordSample: (sample: FlattenedSample) => void;
    onPrintBarcode: (sample: FlattenedSample) => void;
    onExport: (sample: FlattenedSample) => void;
    onCancelSample: (sample: FlattenedSample) => void;
    onRefreshData: () => void;
}

const TestListTable: React.FC<TestListTableProps> = ({
    mode = 'normal',
    samples,
    loading,
    totalRecords,
    currentPage,
    rowsPerPage,
    selectedRow,
    searchValue,
    setSearchValue,
    tempFilters,
    appliedFilters,
    onPageChange,
    onRowClick,
    onSearch,
    onFilterChange,
    onResetFilters,
    onRecordSample,
    onPrintBarcode,
    onExport,
    onCancelSample,
    onRefreshData
}) => {
    // Action column template
    const actionTemplate = (rowData: FlattenedSample) => {
        // Check if test_list has status >= 2 (already sampled or higher)
        const isRecordDisabled = rowData.test_list_status >= 2;

        // Check if test_list has status = 6 (APPROVED) for export
        const isExportDisabled = rowData.test_list_status !== 6;

        return (
            <div className="flex justify-content-center gap-2">
                <GenericButton
                    icon="pi pi-clock"
                    rounded
                    text
                    severity={isRecordDisabled ? "secondary" : "info"}
                    onClick={() => onRecordSample(rowData)}
                    permissions={[Permissions.GET_TEST_REQUEST]}
                    tooltip={isRecordDisabled ? "Mẫu đã được ghi nhận" : "Ghi nhận mẫu"}
                    disabled={isRecordDisabled}
                />
                <GenericButton
                    icon="pi pi-print"
                    rounded
                    text
                    severity="secondary"
                    onClick={() => onPrintBarcode(rowData)}
                    permissions={[Permissions.GET_TEST_REQUEST]}
                    tooltip="In barcode"
                />
                <GenericButton
                    icon="pi pi-file-export"
                    rounded
                    text
                    severity={isExportDisabled ? "secondary" : "success"}
                    onClick={() => onExport(rowData)}
                    permissions={[Permissions.GET_TEST_REQUEST]}
                    tooltip={isExportDisabled ? "Chỉ xuất được khi đã duyệt" : "Export DOC"}
                    disabled={isExportDisabled}
                />
                <GenericButton
                    icon="pi pi-ban"
                    rounded
                    text
                    severity="danger"
                    onClick={() => onCancelSample(rowData)}
                    permissions={[Permissions.GET_TEST_REQUEST]}
                    tooltip="Hủy mẫu"
                />
            </div>
        );
    };

    // Patient code template
    const patientCodeBodyTemplate = (rowData: FlattenedSample) => {
        return rowData.patient_infor.patient_code || 'N/A';
    };

    // Patient name template
    const patientNameBodyTemplate = (rowData: FlattenedSample) => {
        return rowData.patient_infor.patient_name;
    };

    // Status template (using test_list_status)
    const statusBodyTemplate = (rowData: FlattenedSample) => {
        const status = rowData.test_list_status;

        const getStatusStyles = (statusValue: number) => {
            const statusConfig = TestRequestTestListStatusColors[statusValue as keyof typeof TestRequestTestListStatusColors];

            if (statusConfig) {
                return {
                    backgroundColor: statusConfig.backgroundColor,
                    color: statusConfig.color,
                    text: statusConfig.text
                };
            }

            // Default style for unknown status
            return {
                backgroundColor: '#EAEAEA',
                color: '#6C757D',
                text: 'Không xác định'
            };
        };

        const { backgroundColor, color, text } = getStatusStyles(status);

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

    // Test lists template - now shows single test list name
    const testListsBodyTemplate = (rowData: FlattenedSample) => {
        return (
            <div
                style={{
                    padding: '4px 8px',
                    backgroundColor: '#f8f9fa',
                    border: '1px solid #dee2e6',
                    borderRadius: '8px',
                    whiteSpace: 'nowrap',
                    fontSize: '0.875rem',
                    color: '#495057',
                    display: 'inline-block'
                }}
            >
                {rowData.test_list_name}
            </div>
        );
    };

    // Near appointment body template with inline editing
    const nearAppointmentEditableTemplate = (rowData: FlattenedSample) => {
        const [isEditing, setIsEditing] = useState(false);
        const [tempValue, setTempValue] = useState<Date | null>(
            rowData.near_appointment ? new Date(rowData.near_appointment) : null
        );

        // Check if far appointment exists and near appointment is empty
        const canEdit = !rowData.far_appointment || rowData.near_appointment;

        const handleDoubleClick = () => {
            if (canEdit) {
                setIsEditing(true);
            }
        };

        const handleSave = async () => {
            const newValue = tempValue ? tempValue.toISOString() : null;

            // Call API immediately
            try {
                const payload = {
                    sample_id: rowData.sample_id,
                    test_request_id: rowData.test_request_id,
                    near_appointment: newValue
                };

                await api.post('/samples/update-appointment', payload);

                showSuccess('Cập nhật lịch hẹn gần thành công', 'Thành công', { life: 3000 });

                // Refresh data
                onRefreshData();
            } catch (error) {
                console.error('Error updating near appointment:', error);
                // API-error toast removed: axios interceptor displays the backend message.

                // Revert local state on error
                onRefreshData();
            }

            setIsEditing(false);
        };

        const handleCancel = () => {
            setTempValue(rowData.near_appointment ? new Date(rowData.near_appointment) : null);
            setIsEditing(false);
        };

        if (isEditing) {
            return (
                <div className="flex align-items-center gap-2">
                    <Calendar
                        value={tempValue}
                        onChange={(e) => setTempValue(e.value || null)}
                        showTime
                        dateFormat="dd/mm/yy"
                        hourFormat="24"
                        showButtonBar
                        placeholder="Chọn ngày giờ"
                        className="w-full"
                        style={{ width: '120px' }}
                    />
                    <GenericButton
                        icon="pi pi-check"
                        rounded
                        text
                        severity="success"
                        onClick={handleSave}
                    />
                    <GenericButton
                        icon="pi pi-times"
                        rounded
                        text
                        severity="danger"
                        onClick={handleCancel}
                    />
                </div>
            );
        }

        return (
            <div
                onDoubleClick={handleDoubleClick}
                style={{
                    cursor: canEdit ? 'pointer' : 'not-allowed',
                    minHeight: '30px',
                    opacity: canEdit ? 1 : 0.6
                }}
                title={canEdit ? 'Nhấp đúp để chỉnh sửa' : 'Không thể sửa khi đã có hẹn xa'}
            >
                {rowData.near_appointment ? format(new Date(rowData.near_appointment), 'dd/MM/yyyy HH:mm') : 'Chưa có'}
            </div>
        );
    };

    // Far appointment body template with inline editing
    const farAppointmentEditableTemplate = (rowData: FlattenedSample) => {
        const [isEditing, setIsEditing] = useState(false);
        const [tempValue, setTempValue] = useState<Date | null>(
            rowData.far_appointment ? new Date(rowData.far_appointment) : null
        );

        // Check if near appointment exists and far appointment is empty
        const canEdit = !rowData.near_appointment || rowData.far_appointment;

        const handleDoubleClick = () => {
            if (canEdit) {
                setIsEditing(true);
            }
        };

        const handleSave = async () => {
            const newValue = tempValue ? tempValue.toISOString() : null;

            // Call API immediately
            try {
                const payload = {
                    sample_id: rowData.sample_id,
                    test_request_id: rowData.test_request_id,
                    far_appointment: newValue
                };

                await api.post('/samples/update-appointment', payload);

                showSuccess('Cập nhật lịch hẹn xa thành công', 'Thành công', { life: 3000 });

                // Refresh data
                onRefreshData();
            } catch (error) {
                console.error('Error updating far appointment:', error);
                // API-error toast removed: axios interceptor displays the backend message.

                // Revert local state on error
                onRefreshData();
            }

            setIsEditing(false);
        };

        const handleCancel = () => {
            setTempValue(rowData.far_appointment ? new Date(rowData.far_appointment) : null);
            setIsEditing(false);
        };

        if (isEditing) {
            return (
                <div className="flex align-items-center gap-2">
                    <Calendar
                        value={tempValue}
                        onChange={(e) => setTempValue(e.value || null)}
                        showTime
                        dateFormat="dd/mm/yy"
                        hourFormat="24"
                        showButtonBar
                        placeholder="Chọn ngày giờ"
                        className="w-full"
                        style={{ width: '120px' }}
                    />
                    <GenericButton
                        icon="pi pi-check"
                        rounded
                        text
                        severity="success"
                        onClick={handleSave}
                    />
                    <GenericButton
                        icon="pi pi-times"
                        rounded
                        text
                        severity="danger"
                        onClick={handleCancel}
                    />
                </div>
            );
        }

        return (
            <div
                onDoubleClick={handleDoubleClick}
                style={{
                    cursor: canEdit ? 'pointer' : 'not-allowed',
                    minHeight: '30px',
                    opacity: canEdit ? 1 : 0.6
                }}
                title={canEdit ? 'Nhấp đúp để chỉnh sửa' : 'Không thể sửa khi đã có hẹn gần'}
            >
                {rowData.far_appointment ? format(new Date(rowData.far_appointment), 'dd/MM/yyyy HH:mm') : 'Chưa có'}
            </div>
        );
    };

    // Sort options for filter
    const sortOptions = [
        { label: 'Ưu tiên', value: 'priority' },
        { label: 'Ngày tạo (mới nhất)', value: '-created_at' }
    ];

    const tableHeaderSection = () => {
        return (
            <TableHeader
                groupFilters={[
                    // Dòng 1: Tìm kiếm, SampleID, Mã BN, checkbox đã hủy
                    [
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
                            key: 'sample_code',
                            value: tempFilters.sample_code,
                            setValue: (value) => onFilterChange('sample_code', value),
                            type: 'search',
                            placeholder: 'SID (Mã mẫu)',
                            options: []
                        },
                        {
                            key: 'patient_code',
                            value: tempFilters.patient_code,
                            setValue: (value) => onFilterChange('patient_code', value),
                            type: 'search',
                            placeholder: 'Mã BN',
                            options: []
                        },
                        {
                            key: 'canceled',
                            value: tempFilters.canceled,
                            setValue: (value) => onFilterChange('canceled', value),
                            type: 'checkbox',
                            label: 'Đã hủy',
                            tooltip: 'Tích vào để chỉ hiển thị các mẫu đã bị hủy',
                            options: []
                        }
                    ],
                    // Dòng 2: Từ ngày, Đến ngày, Sắp xếp theo
                    [
                        {
                            key: 'start_date',
                            value: tempFilters.start_date ? new Date(tempFilters.start_date) : undefined,
                            setValue: (value) => onFilterChange('start_date', value),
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
                            setValue: (value) => onFilterChange('end_date', value),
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
                            setValue: (value) => onFilterChange('sort', value),
                            options: sortOptions,
                            placeholder: 'Sắp xếp theo',
                            type: 'dropdown'
                        }
                    ]
                ]}
                onSearch={onSearch}
                onReset={onResetFilters}
            />
        );
    };

    return (
        <div
            className="p-3 h-full"
            style={{
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                minWidth: '400px'
            }}
        >
            {/* Tiêu đề Danh sách xét nghiệm */}
            <div className="flex align-items-center mb-3">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "2rem", fontWeight: "600", color: "black" }}>
                        {mode === 'approved' ? 'Duyệt kết quả xét nghiệm' : 'Danh sách xét nghiệm'}
                    </span>
                </div>
            </div>

            <div style={{ flexShrink: 0, minWidth: '400px', marginBottom: '10px' }}>
                {tableHeaderSection()}
            </div>
            <div style={{
                flex: 1,
                overflow: 'auto',
                minHeight: 0,
                minWidth: '400px'
            }}>
                <div className="table-container">
                    <DataTable
                        value={samples || []}
                        loading={loading}
                        totalRecords={totalRecords}
                        lazy
                        paginator
                        first={(currentPage - 1) * rowsPerPage}
                        rows={rowsPerPage}
                        rowsPerPageOptions={[5, 10, 20, 50, 100]}
                        onPage={onPageChange}
                        emptyMessage="Không tìm thấy dữ liệu"
                        className="p-datatable-sm"
                        tableStyle={{ minWidth: '1200px' }}
                        showGridlines
                        rowHover
                        removableSort
                        dataKey="_id"
                        selectionMode="single"
                        selection={selectedRow}
                        onSelectionChange={(e) => onRowClick(e.value as FlattenedSample | null)}
                        metaKeySelection={false}
                        scrollable={false}
                    >
                        <Column
                            header="Thao tác"
                            body={actionTemplate}
                            style={{ width: '150px', textAlign: 'center', minWidth: '150px' }}
                            frozen
                        />
                        <Column
                            field="patient_code"
                            header="Mã BN"
                            body={patientCodeBodyTemplate}
                            style={{ width: '120px', minWidth: '120px' }}
                        />
                        <Column
                            field="patient_name"
                            header="Họ tên"
                            body={patientNameBodyTemplate}
                            style={{ minWidth: '120px' }}
                        />
                        <Column
                            field="near_appointment"
                            header="Hẹn gần"
                            body={nearAppointmentEditableTemplate}
                            style={{ minWidth: '120px' }}
                        />
                        <Column
                            field="far_appointment"
                            header="Hẹn xa"
                            body={farAppointmentEditableTemplate}
                            style={{ minWidth: '120px' }}
                        />
                        <Column
                            field="test_list_status"
                            header="Trạng thái"
                            body={statusBodyTemplate}
                            style={{ minWidth: '150px' }}
                        />
                        <Column
                            field="test_list_name"
                            header="Xét nghiệm"
                            body={testListsBodyTemplate}
                            style={{ minWidth: '200px' }}
                        />
                        <Column
                            field="sample_code"
                            header="Sample ID"
                            style={{ minWidth: '120px' }}
                        />
                        <Column
                            field="test_request_code"
                            header="Mã chỉ định"
                            style={{ minWidth: '120px' }}
                        />
                    </DataTable>
                </div>
            </div>
        </div>
    );
};

export default TestListTable;
