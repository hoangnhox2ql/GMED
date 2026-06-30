import { useState } from 'react';
import { TestCatalogue } from '@/modules/master-data/types/test-catalogue';
import { useTestCatalogue } from '@/modules/master-data/hooks/useTestCatalogue';
import { useTestCatalogueForm } from '@/modules/master-data/hooks/useTestCatalogueForm';
import { useRowHighlightEffects, ActionType } from '@/layout/components/RowHighlightEffects';
import { showDeleteConfirmation, showToggleStatusConfirmation } from '@/layout/components/ConfirmDialogComponent';
import { INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/test-catalogue';

export const useTestCatalogueManager = () => {
    const { testCatalogues, loading, totalRecords, lazyParams, setLazyParams, searchValue, setSearchValue, selectedStatus, setSelectedStatus, onPage, onSort, deleteItem, updateItem, createItem, loadTestCatalogues } = useTestCatalogue();

    const { formData, errors, handleInputChange, validate, resetForm } = useTestCatalogueForm();

    // Dialog states
    const [dialogVisible, setDialogVisible] = useState<boolean>(false);
    const [editMode, setEditMode] = useState<boolean>(false);
    const [selectedCatalogue, setSelectedCatalogue] = useState<TestCatalogue | null>(null);

    // Use the row highlight effects hook
    const { addChangedItem, addDeletingItem, removeDeletingItem, getRowClassName } = useRowHighlightEffects();

    const handleSearchInput = (value: string): void => {
        setSearchValue(value);
    };

    const handleSearchButtonClick = (): void => {
        setLazyParams((prev) => ({
            ...prev,
            first: INITIAL_LAZY_PARAMS.first,
            page: INITIAL_LAZY_PARAMS.page
        }));
        loadTestCatalogues();
    };

    const handleResetFilters = (): void => {
        setSearchValue('');
        setSelectedStatus(null);
        setLazyParams({
            first: INITIAL_LAZY_PARAMS.first,
            rows: INITIAL_LAZY_PARAMS.rows,
            page: INITIAL_LAZY_PARAMS.page,
            sortField: undefined,
            sortOrder: undefined,
            filters: {
                global: {
                    value: null,
                    matchMode: 'contains'
                }
            }
        });
        loadTestCatalogues();
    };

    const handleEdit = (rowData: TestCatalogue): void => {
        setSelectedCatalogue(rowData);
        resetForm({
            test_catalogue_code: rowData.test_catalogue_code,
            test_catalogue_name: rowData.test_catalogue_name,
            description: rowData.description || '',
            status: rowData.status
        });
        setEditMode(true);
        setDialogVisible(true);
    };

    const confirmDelete = (rowData: TestCatalogue): void => {
        showDeleteConfirmation(`danh mục "${rowData.test_catalogue_name}"`, () => handleDelete(rowData));
    };

    const handleDelete = async (rowData: TestCatalogue): Promise<void> => {
        try {
            // Store the ID before deleting
            const deletedId = rowData._id;

            // Use highlight hooks
            addDeletingItem(deletedId);
            addChangedItem(deletedId, ActionType.DELETED);

            // Allow some time for the highlight to be seen
            await new Promise((resolve) => setTimeout(resolve, 800));

            await deleteItem(deletedId);

            // Use highlight hook to remove from deleting items
            removeDeletingItem(deletedId);
        } catch (error) {
            console.error('Error deleting test catalogue:', error);
            // Remove from deleting items in case of error
            removeDeletingItem(rowData._id);
        }
    };

    const confirmToggleStatus = (rowData: TestCatalogue): void => {
        showToggleStatusConfirmation(rowData.status, `danh mục "${rowData.test_catalogue_name}"`, () => handleToggleStatus(rowData));
    };

    const handleToggleStatus = async (rowData: TestCatalogue): Promise<void> => {
        try {
            const updateData = {
                ...rowData,
                status: !rowData.status
            };
            await updateItem(rowData._id, updateData);
        } catch (error) {
            console.error('Lỗi chuyển đổi trạng thái:', error);
        }
    };

    const handleAddNew = (): void => {
        setSelectedCatalogue(null);
        resetForm();
        setEditMode(false);
        setDialogVisible(true);
    };

    const handleSubmit = async (): Promise<void> => {
        if (!validate()) {
            return;
        }

        try {
            if (editMode && selectedCatalogue) {
                await updateItem(selectedCatalogue._id, formData);
                // Add highlight effect for edited item using hook
                addChangedItem(selectedCatalogue._id, ActionType.EDITED);
            } else {
                const response = await createItem(formData);
                // No highlight for new items as they're not visible yet
            }
            setDialogVisible(false);
        } catch (error) {
            console.error('Lỗi khi thêm/cập nhật danh mục:', error);
        }
    };

    const rowClassName = (data: TestCatalogue) => {
        return getRowClassName(data._id);
    };

    return {
        // Data
        testCatalogues,
        loading,
        totalRecords,
        lazyParams,
        searchValue,
        selectedStatus,
        formData,
        errors,

        // State
        dialogVisible,
        editMode,
        selectedCatalogue,

        // Handlers
        handleSearchInput,
        handleSearchButtonClick,
        handleResetFilters,
        handleEdit,
        confirmDelete,
        confirmToggleStatus,
        handleAddNew,
        handleSubmit,
        handleInputChange,
        onPage,
        onSort,
        rowClassName,

        // Dialog actions
        setDialogVisible,
        setSelectedStatus
    };
};
