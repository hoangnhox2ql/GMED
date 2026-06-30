import React, { useState } from 'react';
import { isValid } from 'date-fns';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Props } from '../../types/key.types';
import { CopyToClipboard } from 'react-copy-to-clipboard';
import GenericButton from '@/layout/components/GenericButton';
import { KeyStatus } from '@/modules/device-management/enums/key.enum';
import { formatDate } from '@/modules/base/utils/base.utils';
import { STATUS_OPTIONS } from '../../constants/key.constant';
import { TableHeader } from '@/modules/master-data/components/shared/TableHeader';
import { Permissions } from '@/enums/permissions.enums';

const KeyTable: React.FC<Props> = ({
    keys,
    loading,
    totalRecords,
    lazyParams,
    searchValue,
    selectedStatus,
    onPage,
    onSort,
    setSearchValue,
    setSelectedStatus,
    onSearch,
    onReset,
    onAdd,
    onEdit,
    onDelete,
    onToggleStatus,
    getRowClassName,
    rowsPerPageOptions = [5, 10, 20, 50, 100]
}) => {
    const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

    const maskKey = (value: string): string => {
        if (!value) return '';
        if (value.length <= 8) return '•'.repeat(value.length);
        return `${value.slice(0, 4)}${'•'.repeat(Math.max(value.length - 8, 4))}${value.slice(-4)}`;
    };

    // License keys are masked by default (shoulder-surfing on shared lab
    // workstations); a per-row toggle reveals them, copy always copies the full value.
    const Copy = (rowData: any) => {
        const id = rowData._id ?? rowData.key_value;
        const shown = !!revealedKeys[id];
        return (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '0 0.5rem' }}>
                <span style={{ fontFamily: 'monospace' }}>{shown ? rowData.key_value : maskKey(rowData.key_value)}</span>
                <span className="flex gap-1">
                    <GenericButton
                        icon={shown ? 'pi pi-eye-slash' : 'pi pi-eye'}
                        rounded
                        text
                        tooltip={shown ? 'Ẩn khóa' : 'Hiện khóa'}
                        onClick={() => setRevealedKeys((prev) => ({ ...prev, [id]: !prev[id] }))}
                    />
                    <CopyToClipboard text={rowData.key_value}>
                        <GenericButton icon="pi pi-copy" rounded text tooltip="Sao chép" />
                    </CopyToClipboard>
                </span>
            </div>
        );
    };

    const expirationDateBodyTemplate = (rowData: any) => {
        if (!rowData.end_at) return 'Chưa sử dụng';
        const endDate = new Date(rowData.end_at);
        if (!isValid(endDate)) return 'N/A';
        return formatDate(endDate.toISOString());
    };

    const expBodyTemplate = (rowData: any) => {
        if (!rowData.end_at) return rowData.exp;
        const endDate = new Date(rowData.end_at);
        const now = new Date();
        if (!isValid(endDate)) return 'N/A';
        const diffTime = endDate.getTime() - now.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays <= 0) return '0 (Hết hạn)';
        return diffDays.toString();
    };

    const statusBodyTemplate = (rowData: any) => {
        const status = rowData.status as KeyStatus;
        const statusClassMap: Record<number, string> = {
            [KeyStatus.UNUSED]: 'unuse',
            [KeyStatus.USED]: 'use',
            [KeyStatus.EXPIRED]: 'expired'
        };
        const statusClass = statusClassMap[status] ?? '';
        const statusText = STATUS_OPTIONS.find((o) => o.value === status)?.label ?? 'N/A';
        return <span className={`key-status key-${statusClass}`}>{statusText}</span>;
    };

    const actionBodyTemplate = (rowData: any) => (
        <div className="flex justify-content-center gap-2">
            <GenericButton icon="pi pi-pencil" rounded text severity="info" tooltip="Sửa" onClick={() => onEdit(rowData)} permissions={[Permissions.EXTEND_KEY]} />
            <GenericButton icon="pi pi-trash" rounded text severity="danger" tooltip="Xóa" onClick={() => onDelete(rowData)} permissions={[Permissions.DELETE_KEY]} />
            <GenericButton icon="pi pi-eye" rounded text severity="info" tooltip="Đổi trạng thái" onClick={() => onToggleStatus(rowData)} permissions={[Permissions.GET_KEY]} />
        </div>
    );

    const tableHeaderTemplate = () => {
        return (
            <TableHeader
                filters={[
                    {
                        key: 'search',
                        value: searchValue,
                        setValue: setSearchValue,
                        type: 'search',
                        placeholder: 'Tìm kiếm...',
                        tooltip: 'Tìm kiếm theo giá trị khóa',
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
                onAdd={onAdd}
                addButtonLabel="Thêm khóa"
                addPermissions={[Permissions.ADD_KEY]}
            />
        );
    };

    return (
        <DataTable
            value={keys}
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
            <Column field="stt" header="STT" alignHeader="center" body={(_rowData, options) => ((options as any)?.tableProps?.first ?? 0) + options.rowIndex + 1} className="py-0 text-center" style={{ width: '3%' }} />
            <Column field="key_value" header="Giá trị khóa" alignHeader="center" body={Copy} className="py-0 pr-0" style={{ width: '25%' }} />
            <Column field="exp" header="Số ngày hiệu lực" alignHeader="center" body={expBodyTemplate} className="text-center py-0" style={{ width: '10%' }} />
            <Column field="end_at" header="Ngày hết hiệu lực" alignHeader="center" body={expirationDateBodyTemplate} className="py-0" style={{ width: '12%' }} />
            <Column field="status" header="Trạng thái" alignHeader="center" body={statusBodyTemplate} className="text-center py-0" style={{ width: '10%' }} />
            <Column header="Thao tác" alignHeader="center" body={actionBodyTemplate} className="text-center py-0" />
        </DataTable>
    );
};

export default KeyTable;
