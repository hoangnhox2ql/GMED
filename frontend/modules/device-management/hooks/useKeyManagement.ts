import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import KeyService from '../services/KeyService';
import { KeyData } from '@/modules/device-management/types/key.types';
import { useRowHighlightEffects, ActionType } from '@/layout/components/RowHighlightEffects';
import { validateNewKey, validateRenewDays } from '../validation/key.validation';
import { INITIAL_LAZY_PARAMS } from '../constants/key.constant';
import { LazyParams } from '@/modules/master-data/types/base-types';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';

/**
 * Key-management list hook — TanStack Query (replaces the previous
 * useEffect+useState fetch). Return shape is unchanged so consumers
 * (KeyManagement, KeyTable) need no edits: the list now comes from the query,
 * mutations invalidate queryKeys.keys.all to refresh, and search/filter stay
 * apply-on-demand (the queryFn reads the current searchValue/selectedStatus;
 * the search/reset handlers reset lazyParams which re-runs the query).
 */
export function useKeyManagement() {
    const queryClient = useQueryClient();

    // State
    const [lazyParams, setLazyParams] = useState<LazyParams>(INITIAL_LAZY_PARAMS);
    const [dialogVisible, setDialogVisible] = useState(false);
    const [addDialogVisible, setAddDialogVisible] = useState(false);
    const [renewDialogVisible, setRenewDialogVisible] = useState(false);
    const [selectedRow, setSelectedRow] = useState<KeyData | null>(null);
    const [renewDays, setRenewDays] = useState<number | null>(null);
    const [renewDaysError, setRenewDaysError] = useState<string>('');
    const [newKey, setNewKey] = useState<number | null>(null);
    const [newKeyError, setNewKeyError] = useState<string>('');
    const [searchValue, setSearchValue] = useState('');
    const [selectedStatus, setSelectedStatus] = useState<any>(null);

    // Row highlight effects
    const { addChangedItem, addDeletingItem, removeDeletingItem, getRowClassName } = useRowHighlightEffects();

    // Sort by createdAt
    const sortByCreatedAt = (data: KeyData[]) => {
        return [...data].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    };

    // List query. Search/status stay apply-on-demand (matches prior behaviour):
    // the query key tracks lazyParams; the queryFn reads the current
    // searchValue/selectedStatus; handleSearch/handleResetFilters reset
    // lazyParams which re-runs the query with whatever search value is current.
    const { data, isLoading, isFetching, refetch } = useQuery({
        queryKey: queryKeys.keys.list(lazyParams),
        queryFn: () => KeyService.getKeys(lazyParams.page, lazyParams.rows, searchValue, selectedStatus),
        placeholderData: (prev) => prev
    });

    const keys = data?.data ? sortByCreatedAt(data.data) : [];
    const totalRecords = data?.total ?? 0;
    const loading = isLoading || isFetching;

    useEffect(() => {
        const lastEditedId = localStorage.getItem('lastEditedKeyId');
        if (lastEditedId) {
            addChangedItem(lastEditedId, ActionType.EDITED);
            localStorage.removeItem('lastEditedKeyId');
        }
    }, [keys]);

    // Handlers
    const handleNewKeyChange = (value: number | null) => {
        setNewKey(value);
        setNewKeyError(validateNewKey(value));
    };

    const handleRenewDaysChange = (value: number | null) => {
        setRenewDays(value);
        setRenewDaysError(validateRenewDays(value));
    };

    // Create keys
    const createKeys = async () => {
        const error = validateNewKey(newKey);
        if (error) {
            setNewKeyError(error);
            showError(error, 'Error');
            return;
        }
        try {
            // Sửa lại truyền đúng field quantity cho backend
            const result = await KeyService.createKeys(Number(newKey));
            if (result.data && result.data.length > 0) {
                showSuccess(`Đã tạo thành công ${result.data.length} khóa`, 'Thành công');
                setAddDialogVisible(false);
                setNewKey(null);
                setNewKeyError('');
                setLazyParams((prev) => ({
                    ...prev,
                    page: 1,
                    first: 0
                }));
                queryClient.invalidateQueries({ queryKey: queryKeys.keys.all });
            }
        } catch (error) {
            // API-error toast removed: axios interceptor shows the backend message.
        }
    };

    // Delete key
    const deleteKeyItem = async (keyId: string): Promise<boolean> => {
        try {
            await KeyService.deleteKey(keyId);
            showSuccess('Đã xóa khóa thành công', 'Thành công');
            queryClient.invalidateQueries({ queryKey: queryKeys.keys.all });
            return true;
        } catch (error) {
            // API-error toast removed: axios interceptor shows the backend message.
            return false;
        }
    };

    // Confirm delete
    const confirmDeleteKey = (keyData: KeyData, showDeleteConfirmation: any) => {
        if (!keyData) {
            showError('Không tìm thấy khóa được chọn', 'Error');
            return;
        }
        showDeleteConfirmation(`khóa này`, async () => {
            try {
                const deletedId = keyData._id;
                addDeletingItem(deletedId);
                addChangedItem(deletedId, ActionType.DELETED);
                await new Promise((resolve) => setTimeout(resolve, 800));
                const success = await deleteKeyItem(deletedId);
                if (!success) removeDeletingItem(deletedId);
                return success;
            } catch (error) {
                removeDeletingItem(keyData._id);
                return false;
            }
        });
    };

    // Extend lifetime
    const extendLifetime = async () => {
        if (!selectedRow) {
            showError('Không tìm thấy khóa được chọn', 'Error');
            return;
        }
        const error = validateRenewDays(renewDays);
        if (error) {
            setRenewDaysError(error);
            showError(error, 'Error');
            return;
        }
        try {
            await KeyService.extendKey(selectedRow._id, renewDays as number);
            localStorage.setItem('lastEditedKeyId', selectedRow._id);
            showSuccess(`Đã gia hạn thành công khóa thêm ${renewDays} ngày`, 'Thành công');
            setRenewDialogVisible(false);
            setSelectedRow(null);
            setRenewDays(null);
            setRenewDaysError('');
            queryClient.invalidateQueries({ queryKey: queryKeys.keys.all });
            addChangedItem(selectedRow._id, ActionType.EDITED);
        } catch (error) {
            // API-error toast removed: axios interceptor shows the backend message.
        }
    };

    // Search & filter — reset lazyParams (which changes the query key and re-runs
    // the query with the current searchValue/selectedStatus).
    const handleSearch = async () => {
        setLazyParams((prev) => ({
            ...prev,
            page: 1,
            first: 0
        }));
        // On page 1 the lazyParams object is structurally unchanged, so the query
        // key doesn't change and won't auto-refetch — trigger it explicitly. The
        // queryFn reads the current searchValue/selectedStatus (already set by the
        // input). Mirrors useTestIndices.handleSearch.
        refetch();
    };

    const handleResetFilters = async () => {
        setSearchValue('');
        setSelectedStatus(null);
        setLazyParams((prev) => ({
            ...prev,
            page: 1,
            first: 0
        }));
        // Defer the refetch so it runs after the cleared searchValue/selectedStatus
        // state has flushed (the queryFn reads current state, not the stale values
        // captured this render). Mirrors useTestIndices.handleReset.
        setTimeout(() => {
            refetch();
        }, 0);
    };

    const handleSearchInput = (value: string): void => {
        setSearchValue(value);
    };

    const handleStatusChange = (value: any): void => {
        setSelectedStatus(value);
    };

    const handleSearchButtonClick = async (): Promise<void> => {
        setLazyParams((prev) => ({
            ...prev,
            page: 1,
            first: 0
        }));
        // See handleSearch: explicit refetch so a search on page 1 still applies.
        refetch();
    };

    // Table row class
    const rowClassName = (data: KeyData) => getRowClassName(data._id);

    // Expose all state and handlers
    return {
        totalRecords,
        loading,
        lazyParams,
        setLazyParams,

        dialogVisible,
        setDialogVisible,
        addDialogVisible,
        setAddDialogVisible,
        renewDialogVisible,
        setRenewDialogVisible,
        selectedRow,
        setSelectedRow,
        renewDays,
        setRenewDays,
        renewDaysError,
        setRenewDaysError,
        keys,
        newKey,
        setNewKey,
        newKeyError,
        setNewKeyError,
        searchValue,
        setSearchValue,
        selectedStatus,
        setSelectedStatus,
        handleNewKeyChange,
        handleRenewDaysChange,
        createKeys,
        confirmDeleteKey,
        extendLifetime,
        handleSearch,
        handleResetFilters,
        handleSearchInput,
        handleStatusChange,
        handleSearchButtonClick,
        rowClassName
    };
}
