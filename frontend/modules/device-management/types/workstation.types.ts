import { DataTablePageEvent, DataTableSortEvent } from 'primereact/datatable';

export interface FormData {
    name: string;
    workstation_link: string;
    status: number;
}

export type WorkstationData = {
    _id: string;
    name: string;
    workstation_link: string;
    createdBy: { _id: string; username: string };
    updatedBy: { _id: string; username: string } | null;
    createdAt: string;
    updatedAt: string;
    status: number;
};

export interface Props {
    workstations: WorkstationData[];
    loading: boolean;
    totalRecords: number;
    lazyParams: any;
    searchValue: string;
    selectedStatus: string;
    onPage: (e: DataTablePageEvent) => void;
    onSort: (e: DataTableSortEvent) => void;
    setSearchValue: (value: string) => void;
    setSelectedStatus: (value: string) => void;
    onSearch: () => void;
    onReset: () => void;
    onAdd: () => void;
    onEdit: (workstation: WorkstationData) => void;
    onDelete: (workstation: WorkstationData) => void;
    onToggleStatus: (workstation: WorkstationData) => void;
    getRowClassName: (data: WorkstationData) => string;
    rowsPerPageOptions?: number[];
}