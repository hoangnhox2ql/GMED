import React from 'react';
import { useRouter } from 'next/navigation';

import { Column } from 'primereact/column';
import { DataTable } from 'primereact/datatable';

import { Permissions } from '@/enums/permissions.enums';
import { DeviceStatus } from '@/modules/device-management/enums/device.enum';

import { API_ENDPOINTS, DEVICE_STATUS_LABELS } from '@/modules/device-management/constants/device.constant';

import GenericButton from '@/layout/components/GenericButton';
import { TableHeader } from '@/modules/master-data/components/shared/TableHeader';

import { DeviceData, Props } from '../../types/device.types';

const DeviceListTable: React.FC<Props> = ({
    devices,
    loading,
    totalRecords,
    lazyParams,
    onPage,
    onSort,
    selectedSampleType,
    setSelectedSampleType,
    sampleTypeOptions,
    selectedStatus,
    setSelectedStatus,
    statusOptions,
    searchValue,
    setSearchValue,
    handleSearch,
    handleResetFilters,
    actionHandlers
}) => {
    const router = useRouter();

    const actionBodyTemplate = (rowData: DeviceData) => {
        const isActive = rowData.status === DeviceStatus.ACTIVE;
        const isInactive = rowData.status === DeviceStatus.INACTIVE;
        const canToggleLock = rowData.status === DeviceStatus.ACTIVE || rowData.status === DeviceStatus.INACTIVE;
        return (
            <div className="flex justify-content-center align-items-center gap-2">
                <GenericButton icon="pi pi-pencil" tooltip="Chỉnh sửa" rounded text severity="info" onClick={() => actionHandlers.onEdit(rowData)} permissions={[Permissions.EDIT_DEVICE]} />
                <GenericButton icon="pi pi-slack" tooltip="Cấu hình chỉ số xét nghiệm máy" rounded text severity="help" onClick={() => actionHandlers.onConfig(rowData)} permissions={[Permissions.EDIT_DEVICE_TEST_INDEX]} />
                {isActive && <GenericButton icon="pi pi-unlock" tooltip="Khóa thiết bị" rounded text severity="warning" onClick={() => actionHandlers.onDisconnect(rowData)} permissions={[Permissions.DISCONNECT_DEVICE]} />}
                {isInactive && <GenericButton icon="pi pi-lock" tooltip="Kích hoạt thiết bị" rounded text severity="success" onClick={() => actionHandlers.onActivate(rowData)} permissions={[Permissions.CONNECT_DEVICE]} />}
                {!canToggleLock && <GenericButton icon="pi pi-lock" tooltip="Không thể thay đổi trạng thái khóa" rounded text severity="secondary" style={{ cursor: 'not-allowed' }} />}
                <GenericButton icon="pi pi-trash" tooltip="Xóa thiết bị" rounded text severity="danger" onClick={() => actionHandlers.onDelete(rowData)} permissions={[Permissions.DELETE_DEVICE]} />
            </div>
        );
    };

    const sampleBodyTemplate = (rowData: DeviceData) => {
        const { sample_type } = rowData;

        if (!sample_type) return 'N/A';

        if (typeof sample_type === 'object' && sample_type !== null) {
            const sampleType = sample_type as { type_name?: string };
            return sampleType.type_name ?? 'Sample Type Object';
        }

        return String(sample_type);
    };

    const statusBodyTemplate = (rowData: DeviceData) => {
        const status = rowData.status as DeviceStatus;
        let statusText = DEVICE_STATUS_LABELS.find(item => item.value === status)?.label || '-';

        const statusClassMap: Record<DeviceStatus, string> = {
            [DeviceStatus.ACTIVE]: 'active',
            [DeviceStatus.INACTIVE]: 'inactive',
            [DeviceStatus.NOT_CHECKED]: 'notchecked',
            [DeviceStatus.CHECKING]: 'checking'
        };

        const statusClass = statusClassMap[status] ?? 'unknown';

        return (
            <div className="flex justify-content-center">
                <span className={`device-status device-${statusClass}`}>{statusText}</span>
            </div>
        );
    };

    const workstationBodyTemplate = (rowData: DeviceData) => {
        const { workstation } = rowData;

        if (!workstation) return 'N/A';

        if (typeof workstation === 'object' && workstation !== null) {
            const workstationData = workstation as { name?: string };
            return workstationData.name ?? 'Workstation Object';
        }

        return String(workstation);
    };

    const tableHeaderTemplate = () => {
        return (
            <TableHeader
                filters={[
                    {
                        key: 'search',
                        value: searchValue,
                        setValue: setSearchValue,
                        options: [],
                        placeholder: 'Tìm kiếm...',
                        type: 'search'
                    },
                    {
                        key: 'sampleType',
                        value: selectedSampleType,
                        setValue: setSelectedSampleType,
                        options: sampleTypeOptions,
                        placeholder: 'Mẫu xét nghiệm',
                        type: 'dropdown'
                    },
                    {
                        key: 'status',
                        value: selectedStatus,
                        setValue: setSelectedStatus,
                        options: statusOptions,
                        placeholder: 'Trạng thái',
                        type: 'dropdown'
                    }
                ]}
                onSearch={handleSearch}
                onReset={handleResetFilters}
                onAdd={() => router.push(API_ENDPOINTS.ADD_DEVICE)}
                addButtonLabel="Thêm kết nối"
            />
        );
    };

    return (
        <DataTable
            value={devices}
            dataKey="_id"
            loading={loading}
            emptyMessage="Không tìm thấy dữ liệu"
            paginator
            totalRecords={totalRecords}
            rows={lazyParams.rows}
            first={(lazyParams.page - 1) * lazyParams.rows}
            rowsPerPageOptions={[5, 10, 15]}
            onPage={onPage}
            onSort={onSort}
            header={tableHeaderTemplate}
            scrollable
            responsiveLayout="scroll"
            style={{ width: '100%' }}
            showGridlines={true}
            size="small"
            rowHover
            lazy
            reorderableColumns
        >
            <Column field="stt" header="STT" body={(_rowData, options) => ((options as any)?.tableProps?.first ?? 0) + options.rowIndex + 1} alignHeader="center" bodyStyle={{ textAlign: 'center' }} className="py-0" style={{ width: '3%' }} />
            <Column field="device_name" header="Tên thiết bị" className="py-0" style={{ width: '16%' }} headerStyle={{ textAlign: 'center' }}></Column>
            <Column field="device_code" header="Mã thiết bị" className="py-0" style={{ width: '10%' }} headerStyle={{ textAlign: 'center' }}></Column>
            <Column field="workstation" header="Máy trạm" className="py-0" style={{ width: '15%' }} headerStyle={{ textAlign: 'center' }} body={workstationBodyTemplate}></Column>
            <Column field="type_name" header="Mẫu Xét Nghiệm" className="py-0" style={{ width: '10%' }} headerStyle={{ textAlign: 'center' }} body={sampleBodyTemplate}></Column>
            <Column field="supplier" header="Hãng Sản Xuất" className="py-0" style={{ width: '10%' }} headerStyle={{ textAlign: 'center' }}></Column>
            <Column field="device_protocol" header="Loại kết nối" className="py-0" style={{ width: '8%' }} headerStyle={{ textAlign: 'center' }}></Column>
            <Column field="status" body={statusBodyTemplate} header="Trạng thái" className="py-0" style={{ width: '12%' }} headerStyle={{ textAlign: 'center' }}></Column>
            <Column body={actionBodyTemplate} header="Thao tác" className="py-0" headerStyle={{ textAlign: 'center' }}></Column>
        </DataTable>
    );
};

export default DeviceListTable;
