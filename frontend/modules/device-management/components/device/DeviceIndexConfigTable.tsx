import React from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Tag } from 'primereact/tag';
import GenericButton from '@/layout/components/GenericButton';

interface DeviceIndexConfigTableProps {
    deviceTestIndices: any[];
    loading: boolean;
    rows: number;
    totalRecords?: number;
    first?: number;
    onPage?: (event: { first: number; rows: number }) => void;
    onEdit: (row: any) => void;
    onDelete: (row: any) => void;
}

const DeviceIndexConfigTable: React.FC<DeviceIndexConfigTableProps> = ({
    deviceTestIndices,
    loading,
    rows,
    totalRecords,
    first = 0,
    onPage,
    onEdit,
    onDelete
}) => {
    const actionBodyTemplate = (rowData: any) => (
        <div className="flex justify-content-center gap-2">
            <GenericButton
                label=""
                icon="pi pi-pencil"
                className="p-button-rounded p-button-text"
                onClick={() => onEdit(rowData)}
                severity="info"
                tooltip="Chỉnh sửa"
                tooltipOptions={{ position: 'top' }}
            />
            <GenericButton
                label=""
                icon="pi pi-trash"
                className="p-button-rounded p-button-text"
                onClick={() => onDelete(rowData)}
                severity="danger"
                tooltip="Xóa"
                tooltipOptions={{ position: 'top' }}
            />
        </div>
    );

    const statusBodyTemplate = (rowData: any) => {
        const isActive = rowData.status === 'Active';
        return (
            <div className="flex justify-content-center">
                <Tag
                    value={isActive ? 'Hoạt động' : 'Vô hiệu'}
                    severity={isActive ? 'success' : 'danger'}
                    style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem' }}
                />
            </div>
        );
    };

    return (
        <DataTable
            value={deviceTestIndices}
            paginator
            rows={rows}
            rowsPerPageOptions={[5, 10, 20, 50]}
            totalRecords={totalRecords}
            first={first}
            onPage={onPage ? (e) => onPage({ first: e.first, rows: e.rows }) : undefined}
            lazy={!!onPage}
            showGridlines
            rowHover
            responsiveLayout="scroll"
            emptyMessage="Không tìm thấy dữ liệu"
            loading={loading}
            size="small"
        >
            <Column
                header="STT"
                body={(_row, opts) => (opts as any)?.rowIndex + 1 + first}
                style={{ width: '5%' }}
                headerStyle={{ textAlign: 'center' }}
                bodyStyle={{ textAlign: 'center' }}
            />
            <Column body={actionBodyTemplate} header="Thao tác" style={{ width: '10%' }} headerStyle={{ textAlign: 'center' }} bodyStyle={{ textAlign: 'center' }} />
            <Column field="code" header="Mã chỉ số" sortable style={{ width: '12%' }} />
            <Column field="name" header="Tên chỉ số" sortable style={{ width: '20%' }} />
            <Column field="machineCode" header="Mã chỉ số trên máy" sortable style={{ width: '15%' }} />
            <Column field="unit" header="Đơn vị trả về" sortable style={{ width: '10%' }} />
            <Column field="conversionValue" header="Hệ số chuyển đổi" sortable style={{ width: '12%' }} bodyStyle={{ textAlign: 'right' }} />
            <Column body={statusBodyTemplate} header="Trạng thái" style={{ width: '10%' }} headerStyle={{ textAlign: 'center' }} />
        </DataTable>
    );
};

export default DeviceIndexConfigTable;