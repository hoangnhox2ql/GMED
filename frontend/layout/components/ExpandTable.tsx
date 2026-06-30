import React, { useState } from 'react';
import { DataTable, DataTableExpandedRows } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Tooltip } from 'primereact/tooltip';

export interface ColumnConfig {
    field: string;
    header: string;
    sortable?: boolean;
    width?: string;
    headerStyle?: React.CSSProperties;
    bodyStyle?: React.CSSProperties;
    style?: React.CSSProperties;
    bodyTemplate?: (rowData: any) => JSX.Element;
}

export interface ExpandTableProps {
    data: any[];
    columns: ColumnConfig[];
    groupField: string;
    tableStyle?: React.CSSProperties;
    resizableColumns?: boolean;
    columnResizeMode?: 'fit' | 'expand';
    headerTemplate?: (data: any) => JSX.Element;
    sortField?: string;
    sortOrder?: 1 | -1;
    className?: string;
    loading?: boolean;
    emptyMessage?: string;
    expandedRows?: any;
    onRowToggle?: (e: any) => void;
    renderActions?: () => React.ReactNode;
}

const ExpandTable: React.FC<ExpandTableProps> = ({
    data,
    columns,
    groupField,
    tableStyle = { minWidth: '50rem' },
    resizableColumns = true,
    columnResizeMode = 'fit',
    headerTemplate,
    sortField,
    sortOrder = 1,
    className,
    loading = false,
    emptyMessage = 'Không có dữ liệu',
    expandedRows: controlledExpandedRows,
    onRowToggle,
    renderActions
}) => {
    const [internalExpandedRows, setInternalExpandedRows] = useState<DataTableExpandedRows | DataTableExpandedRows[]>([]);

    // Use controlled or internal state for expanded rows
    const expandedRows = controlledExpandedRows !== undefined ? controlledExpandedRows : internalExpandedRows;
    const handleRowToggle = onRowToggle || ((e: any) => setInternalExpandedRows(e.data));

    const defaultHeaderTemplate = (data: any): JSX.Element => {
        const groupValue = data[groupField];
        return (
            <div className="flex align-items-center justify-content-between w-full">
                <span className="font-bold">{groupValue}</span>
            </div>
        );
    };

    const renderColumns = () => {
        return columns.map((col, index) => (
            <Column
                key={index}
                field={col.field}
                header={col.header}
                sortable={col.sortable}
                headerStyle={col.headerStyle}
                bodyStyle={col.bodyStyle}
                style={col.style}
                body={col.bodyTemplate}
            />
        ));
    };

    return (
        <>
            <Tooltip target=".p-tooltip-target" />
            <DataTable
                value={data}
                rowGroupMode="subheader"
                groupRowsBy={groupField}
                sortMode="single"
                sortField={sortField || groupField}
                sortOrder={sortOrder}
                expandableRowGroups
                expandedRows={expandedRows}
                onRowToggle={handleRowToggle}
                rowGroupHeaderTemplate={headerTemplate || defaultHeaderTemplate}
                tableStyle={tableStyle}
                resizableColumns={resizableColumns}
                columnResizeMode={columnResizeMode}
                className={className}
                loading={loading}
                emptyMessage={emptyMessage}
            >
                {renderColumns()}
            </DataTable>

            {renderActions && renderActions()}
        </>
    );
};

export default ExpandTable;
