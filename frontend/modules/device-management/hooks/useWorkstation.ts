import { useState, useEffect } from 'react';
import { DataTablePageEvent } from 'primereact/datatable';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/config/queryKeys';

import { useRowHighlightEffects, ActionType } from '@/layout/components/RowHighlightEffects';

import { DeleteWorkstation, ListWorkstations, ActivateWorkstation, DeactivateWorkstation } from '@/modules/device-management/api/WorkstationApi';
import { WorkstationStatus } from '@/modules/device-management/enums/workstation.enum';
import { INITIAL_LAZY_PARAMS } from '@/modules/device-management/constants/workstation.constant';
import { WorkstationData } from '@/modules/device-management/types/workstation.types';
import { LazyParams } from '@/modules/master-data/types/base-types';
import { showSuccess } from '@/modules/admin/api/globalToast';

/**
 * Workstation list hook — TanStack Query (replaces the previous
 * useEffect+useState fetch). Return shape is unchanged so consumers
 * (WorkstationTable + workstations/page.tsx) need no edits: `loadWorkstations()`
 * now refetches the query, so the existing post-create / post-update refresh
 * still works. Mutations invalidate queryKeys.workstations.all, which (prefix
 * match) also clears the options dropdown.
 */
export const useWorkstation = () => {
    const [lazyParams, setLazyParams] = useState<LazyParams>(INITIAL_LAZY_PARAMS);
    const [searchValue, setSearchValue] = useState('');
    const [selectedStatus, setSelectedStatus] = useState<any>(null);
    const [editDialogVisible, setEditDialogVisible] = useState(false);
    const [editingWorkstation, setEditingWorkstation] = useState<WorkstationData | null>(null);

    const queryClient = useQueryClient();
    const { addChangedItem, addDeletingItem, removeDeletingItem, getRowClassName } = useRowHighlightEffects();

    // Search/status stay apply-on-demand (matches prior behaviour): the query key
    // tracks lazyParams; the queryFn reads the current searchValue/selectedStatus;
    // loadWorkstations() (= refetch) re-runs with whatever values are current.
    const { data, isLoading, isFetching, refetch, error } = useQuery({
        queryKey: queryKeys.workstations.list(lazyParams),
        queryFn: () =>
            ListWorkstations({
                search: searchValue,
                status: selectedStatus ?? undefined,
                page: Math.max(1, lazyParams.page),
                pageSize: lazyParams.rows
            }),
        placeholderData: (prev) => prev
    });

    const workstations: WorkstationData[] = data?.data ?? [];
    const totalRecords: number = data?.total ?? 0;
    const loading = isLoading || isFetching;

    // The axios interceptor auto-shows API errors; just log here.
    useEffect(() => {
        if (error) {
            console.error('Lỗi khi tải dữ liệu:', error);
        }
    }, [error]);

    const loadWorkstations = async (): Promise<void> => {
        await refetch();
    };

    const handleSearchInput = (value: string): void => {
        setSearchValue(value);
    };

    const handleStatusChange = (value: string): void => {
        setSelectedStatus(value);
    };

    const handleSearchButtonClick = (): void => {
        setLazyParams((prev) => ({
            ...prev,
            first: INITIAL_LAZY_PARAMS.first,
            page: INITIAL_LAZY_PARAMS.page
        }));
        loadWorkstations();
    };

    const handleResetFilters = (): void => {
        setSearchValue('');
        setSelectedStatus(null);
        setLazyParams({
            ...INITIAL_LAZY_PARAMS
        });
        setTimeout(() => {
            loadWorkstations();
        }, 0);
    };

    const handleEdit = (rowData: WorkstationData): void => {
        setEditingWorkstation(rowData);
        setEditDialogVisible(true);
    };

    const handleDelete = async (rowData: WorkstationData): Promise<void> => {
        try {
            const deletedId = rowData._id;
            addDeletingItem(deletedId);
            addChangedItem(deletedId, ActionType.DELETED);
            await new Promise((resolve) => setTimeout(resolve, 800));
            const result = await DeleteWorkstation(deletedId);
            removeDeletingItem(deletedId);
            queryClient.invalidateQueries({ queryKey: queryKeys.workstations.all });
            showSuccess(result?.message || 'Đã xóa máy trạm thành công', 'Thành công', { life: 3000 });
        } catch (error: any) {
            console.error('Error deleting workstation:', error);
            removeDeletingItem(rowData._id);
        }
    };

    const handleToggleStatus = async (rowData: WorkstationData): Promise<void> => {
        try {
            const currentStatus = typeof rowData.status === 'string' ? parseInt(rowData.status) : rowData.status;
            if (currentStatus === WorkstationStatus.ACTIVE) {
                const result = await DeactivateWorkstation(rowData._id);
                addChangedItem(rowData._id, ActionType.EDITED);
                queryClient.invalidateQueries({ queryKey: queryKeys.workstations.all });
                showSuccess(result?.message || 'Đã vô hiệu hóa máy trạm', 'Thành công', { life: 3000 });
            } else {
                const result = await ActivateWorkstation(rowData._id);
                addChangedItem(rowData._id, ActionType.EDITED);
                queryClient.invalidateQueries({ queryKey: queryKeys.workstations.all });
                showSuccess(result?.message || 'Đã kiểm tra và kích hoạt máy trạm (nếu sẵn sàng)', 'Thành công', { life: 3000 });
            }
        } catch (error: any) {
            console.error('Lỗi thay đổi trạng thái máy trạm:', error);
        }
    };

    const onPage = (e: DataTablePageEvent) => {
        const newPage = Math.max(1, Math.floor(e.first / e.rows) + 1);
        setLazyParams((prev) => ({
            ...prev,
            first: e.first,
            rows: e.rows,
            page: newPage
        }));
    };

    const onSort = (e: any) => {
        setLazyParams((prev) => ({
            ...prev,
            sortField: e.sortField || '',
            sortOrder: e.sortOrder || undefined
        }));
    };

    return {
        workstations,
        loading,
        totalRecords,
        editDialogVisible,
        editingWorkstation,
        lazyParams,
        setLazyParams,
        searchValue,
        setSearchValue,
        selectedStatus,
        setSelectedStatus,
        setEditDialogVisible,
        loadWorkstations,
        handleSearchInput,
        handleStatusChange,
        handleSearchButtonClick,
        handleResetFilters,
        handleEdit,
        handleDelete,
        handleToggleStatus,
        getRowClassName,
        onPage,
        onSort
    };
};
