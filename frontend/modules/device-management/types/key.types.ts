import { LazyParams } from '@/modules/master-data/types/base-types';
import { DataTablePageEvent, DataTableSortEvent } from 'primereact/datatable';

export interface KeyData {
    key_value: string;
    status: 1 | 2 | 3;
    exp: number;
    used_at: string | null;
    end_at: string | null;
    created_by: string | null;
    updated_by: string | null;
    workstation_link: string | null;
    _id: string;
    __v: number;
    createdAt: string;
    updatedAt: string;
}

export interface FormData {
    key_value: string;
    key_quantity?: number;
}

export interface Props {
    keys: KeyData[];
    loading: boolean;
    totalRecords: number;
    lazyParams: LazyParams;
    rowsPerPageOptions?: number[];

    searchValue: string;
    setSearchValue: (value: string) => void;
    selectedStatus: any;
    setSelectedStatus: (value: any) => void;
    onSearch: () => void;
    onReset: () => void;

    onPage: (e: DataTablePageEvent) => void;
    onSort: (e: DataTableSortEvent) => void;

    onAdd: () => void;
    onEdit: (key: KeyData) => void;
    onDelete: (key: KeyData) => void;
    onToggleStatus: (key: KeyData) => void;

    // Hiển thị
    getRowClassName: (data: KeyData) => string;
}