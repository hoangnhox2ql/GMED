import { useRef, useEffect } from 'react';
import { showDeleteConfirmation } from '@/layout/components/ConfirmDialogComponent';
import { useRowHighlightEffects, ActionType } from '@/layout/components/RowHighlightEffects';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { TestIndex } from '@/modules/master-data/types/test-indicators';
import { testIndexService } from '../services/testIndexService';
import { showSuccess } from '@/modules/admin/api/globalToast';

interface UseTestIndexHandlersProps {
    setSearchValue: (value: string) => void;
    handleSearch: () => void;
    handleReset: () => void;
    loadTestIndices: () => Promise<void>;
    resetForm: () => void;
    formData: any;
    editMode: boolean;
    handleSubmit: (onSuccess: (response?: any) => void) => void;
}

export const useTestIndexHandlers = ({ setSearchValue, handleSearch, handleReset, loadTestIndices, resetForm, formData, editMode, handleSubmit }: UseTestIndexHandlersProps) => {
    const { addChangedItem, addDeletingItem, removeDeletingItem } = useRowHighlightEffects();
    const queryClient = useQueryClient();

    // Invalidate every cached ['testIndices', ...] query (management table AND the
    // test-service index picker) so they refetch after a create/update/delete.
    const invalidateTestIndexCaches = () => {
        queryClient.invalidateQueries({ queryKey: queryKeys.testIndices.all });
    };

    // Reference to new item ID for navigation
    const newItemIdRef = useRef<string | null>(null);

    const handleSearchInput = (value: string) => {
        setSearchValue(value);
    };

    const handleSearchButtonClick = () => {
        handleSearch();
    };

    const handleResetFilters = () => {
        handleReset();
    };

    // Modified handleAddSuccess to store the new item ID for navigation
    const handleAddSuccess = (newItemId: string) => {
        console.log('Add success - storing new item ID:', newItemId);
        newItemIdRef.current = newItemId;
        loadTestIndices();
        invalidateTestIndexCaches();
        resetForm();
    };

    // Special success handler for edit operations
    const handleEditSuccess = () => {
        const editedId = formData._id;

        if (editedId) {
            loadTestIndices().then(() => {
                addChangedItem(editedId, ActionType.EDITED);
            });
        } else {
            loadTestIndices();
        }
        invalidateTestIndexCaches();
        resetForm();
    };

    // Create a wrapper for the handleSubmit function
    const handleWrappedSubmit = (onSuccess: (id?: string) => void) => {
        handleSubmit((response?: any) => {
            const newItemId = response && response.data && response.data._id;
            onSuccess(newItemId);
        });
    };

    // Delete function
    const handleDelete = async (rowData: TestIndex) => {
        showDeleteConfirmation(`chỉ số xét nghiệm "${rowData.index_name}"`, async () => {
            try {
                const deletedId = rowData._id;

                // Use highlight hooks
                addDeletingItem(deletedId);
                addChangedItem(deletedId, ActionType.DELETED);

                // Allow some time for the highlight to be seen
                await new Promise((resolve) => setTimeout(resolve, 800));

                const success = await testIndexService.deleteTestIndex(deletedId);

                if (success) {
                    await loadTestIndices();
                    invalidateTestIndexCaches();

                    showSuccess('Đã xóa chỉ số xét nghiệm', 'Thành công', { life: 3000 });
                }

                // Remove from deleting items
                removeDeletingItem(deletedId);
            } catch (error) {
                console.error('Lỗi khi xóa chỉ số xét nghiệm:', error);

                // Remove from deleting items in case of error
                removeDeletingItem(rowData._id);
                // API-error toast removed: axios interceptor auto-displays the backend message
            }
        });
    };

    return {
        handleAddSuccess,
        handleEditSuccess,
        handleDelete,
        handleSearchInput,
        handleSearchButtonClick,
        handleResetFilters,
        handleWrappedSubmit
    };
};
