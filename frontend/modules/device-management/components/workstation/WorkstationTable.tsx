import { Column } from 'primereact/column';
import { DataTable } from 'primereact/datatable';

import GenericButton from '@/layout/components/GenericButton';
import { showDeleteConfirmation, showToggleStatusConfirmation } from '@/layout/components/ConfirmDialogComponent';
import { Permissions } from '@/enums/permissions.enums';
import { WorkstationStatus } from '@/modules/device-management/enums/workstation.enum';
import { STATUS_OPTIONS } from '@/modules/device-management/constants/workstation.constant';
import { TableHeader } from '@/modules/master-data/components/shared/TableHeader';
import { WorkstationData, Props } from '@/modules/device-management/types/workstation.types';

export const WorkstationTable: React.FC<Props> = ({
    workstations,
    loading,
    totalRecords,
    lazyParams,
    searchValue,
    selectedStatus,
    setSelectedStatus,
    onPage,
    onSort,
    setSearchValue,
    onSearch,
    onReset,
    onAdd,
    onEdit,
    onDelete,
    onToggleStatus,
    getRowClassName,
    rowsPerPageOptions = [5, 10, 20, 50, 100]
}) => {
    const statusBodyTemplate = (rowData: WorkstationData): JSX.Element => {
        const statusNum = parseInt(String(rowData.status));
        let label = 'Không hoạt động';
        if (statusNum === WorkstationStatus.ACTIVE) label = 'Hoạt động';
        else if (statusNum === WorkstationStatus.PENDING) label = 'Đang chờ';
        return (
            <div className="text-center">
                <span className={`status-badge status-${statusNum === WorkstationStatus.ACTIVE ? 'active' : statusNum === WorkstationStatus.PENDING ? 'pending' : 'inactive'}`}>{label}</span>
            </div>
        );
    };

    const actionBodyTemplate = (rowData: WorkstationData): JSX.Element => {
        return (
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <GenericButton icon="pi pi-pencil" rounded text tooltip="Sửa" onClick={() => onEdit(rowData)} permissions={[Permissions.EDIT_WORKSTATION]} />
                <GenericButton
                    icon="pi pi-trash"
                    severity="danger"
                    rounded
                    text
                    tooltip="Xóa"
                    onClick={() => {
                        showDeleteConfirmation(`máy trạm "${rowData.name}"`, () => onDelete(rowData));
                    }}
                    permissions={[Permissions.DELETE_WORKSTATION]}
                />
                <GenericButton
                    icon={parseInt(String(rowData.status)) === WorkstationStatus.ACTIVE ? 'pi pi-lock' : 'pi pi-lock-open'}
                    severity={parseInt(String(rowData.status)) === WorkstationStatus.ACTIVE ? 'warning' : 'success'}
                    rounded
                    text
                    tooltip={parseInt(String(rowData.status)) === WorkstationStatus.ACTIVE ? 'Khóa' : 'Mở khóa'}
                    onClick={() => {
                        const statusNum = parseInt(String(rowData.status));
                        showToggleStatusConfirmation(statusNum === WorkstationStatus.ACTIVE, `máy trạm "${rowData.name}"`, () => onToggleStatus(rowData));
                    }}
                    permissions={[Permissions.EDIT_WORKSTATION]}
                />
            </div>
        );
    };

    const tableHeaderTemplate = () => {
        return (
            <TableHeader
                filters={[
                    {
                        key: 'search',
                        value: searchValue,
                        setValue: setSearchValue,
                        type: 'search',
                        placeholder: 'Tìm kiếm tên máy trạm...',
                        tooltip: 'Tìm kiếm theo tên máy trạm',
                        options: []
                    },
                    {
                        key: 'status',
                        value: selectedStatus,
                        setValue: setSelectedStatus,
                        options: STATUS_OPTIONS,
                        placeholder: 'Trạng thái'
                    }
                ]}
                onSearch={onSearch}
                onReset={onReset}
                // onAdd={onAdd}
                // addButtonLabel="Thêm mới máy trạm"
                // addPermissions={[Permissions.ADD_WORKSTATION]}
            />
        );
    };

    return (
        <DataTable
            value={workstations}
            loading={loading}
            totalRecords={totalRecords}
            lazy
            dataKey="_id"

            paginator
            rows={lazyParams.rows}
            rowsPerPageOptions={rowsPerPageOptions}
            first={(lazyParams.page - 1) * lazyParams.rows}
            onPage={onPage}
            onSort={onSort}
            
            rowClassName={getRowClassName}
            header={tableHeaderTemplate}
            showGridlines
            rowHover
            sortField={lazyParams.sortField}
            sortOrder={lazyParams.sortOrder}
            responsiveLayout="scroll"
            emptyMessage="Không tìm thấy dữ liệu"
        >
            <Column field="stt" header="STT" body={(_rowData, options) => ((options as any)?.tableProps?.first ?? 0) + options.rowIndex + 1} alignHeader="center" bodyStyle={{ textAlign: 'center', padding: '0' }} style={{ width: '3%' }} />
            <Column field="name" header="Tên máy trạm" sortable style={{ width: '20%' }} />
            <Column field="workstation_link" header="Đường dẫn" style={{ width: '15%' }} />
            <Column field="status" header="Trạng thái" body={statusBodyTemplate} bodyStyle={{ textAlign: 'center', padding: '0' }} style={{ width: '10%', textAlign: 'center' }} />
            <Column body={actionBodyTemplate} header="Thao tác" bodyStyle={{ textAlign: 'center', padding: '0' }} style={{ textAlign: 'center' }} />
        </DataTable>
    );
};
