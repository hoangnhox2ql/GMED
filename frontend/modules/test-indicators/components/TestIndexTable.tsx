"use client";
import React from "react";
import { DataTable, SortOrder } from "primereact/datatable";
import { Column } from "primereact/column";

import { TestIndex } from "@/modules/master-data/types/test-indicators";
import { useTestIndices } from "@/modules/master-data/hooks/useTestIndices";
import { useTestIndexForm } from "@/modules/master-data/hooks/useTestIndexForm";
import TestIndexForm from "@/modules/master-data/components/test-indicators/TestIndexForm";
import ConfirmDialogComponent from "@/layout/components/ConfirmDialogComponent";
import { useRowHighlightEffects, HighlightStyles } from "@/layout/components/RowHighlightEffects";
import { TableHeader } from "@/modules/master-data/components/shared/TableHeader";
import { Permissions } from "@/enums/permissions.enums";

import { useTestIndexHandlers } from "../hooks/useTestIndexHandlers";
import { useTestIndexTemplates } from "../hooks/useTestIndexTemplates";

export const TestIndexTable: React.FC = () => {
    // Use the row highlight effects hook
    const { getRowClassName } = useRowHighlightEffects();

    // Data hooks
    const {
        testIndices,
        loading,
        totalRecords,
        lazyParams,
        searchValue,
        setSearchValue,
        handleSearch,
        handleReset,
        onPage,
        onSort,
        loadTestIndices
    } = useTestIndices();

    // Form hooks
    const {
        formData,
        formErrors,
        isSubmitting,
        dialogVisible,
        editMode,
        setDialogVisible,
        handleInputChange,
        handleSubmit,
        openEditDialog,
        openCreateDialog,
        resetForm
    } = useTestIndexForm();

    // Custom handlers
    const {
        handleAddSuccess,
        handleEditSuccess,
        handleDelete,
        handleSearchInput,
        handleSearchButtonClick,
        handleResetFilters,
        handleWrappedSubmit
    } = useTestIndexHandlers({
        setSearchValue,
        handleSearch,
        handleReset,
        loadTestIndices,
        resetForm,
        formData,
        editMode,
        handleSubmit
    });

    // Template functions
    const {
        valueTypeTemplate,
        normalValueTemplate,
        actionBodyTemplate
    } = useTestIndexTemplates({
        openEditDialog,
        handleDelete
    });

    // Row class function
    const rowClassName = (data: TestIndex) => {
        return getRowClassName(data._id);
    };

    // Table header section
    const tableHeaderSection = () => {
        return (
            <TableHeader
                filters={[
                    {
                        key: 'search',
                        value: searchValue,
                        setValue: handleSearchInput,
                        type: 'search',
                        placeholder: 'Tìm kiếm...',
                        tooltip: 'Tìm kiếm theo mã hoặc tên chỉ số và tên viết tắt',
                        options: []
                    }
                ]}
                onSearch={handleSearchButtonClick}
                onReset={handleResetFilters}
                onAdd={openCreateDialog}
                addButtonLabel="Thêm chỉ số xét nghiệm"
                addPermissions={[Permissions.ADD_TEST_INDEX]}
            />
        );
    };

    return (
        <>
            <ConfirmDialogComponent />

            {/* Use HighlightStyles component for styles */}
            <HighlightStyles />

            <DataTable
                value={testIndices}
                loading={loading}
                lazy
                dataKey="_id"
                paginator
                first={(lazyParams.page - 1) * lazyParams.rows}
                rows={lazyParams.rows}
                totalRecords={totalRecords}
                rowsPerPageOptions={[5, 10, 20, 50, 100]}
                onPage={onPage}
                onSort={onSort}
                sortField={lazyParams.sortField}
                sortOrder={lazyParams.sortOrder as SortOrder}
                header={tableHeaderSection}
                emptyMessage="Không tìm thấy dữ liệu"
                rowHover
                rowClassName={rowClassName}
                responsiveLayout="scroll"
                showGridlines
            >
                <Column field="test_index_code" header="Mã chỉ số" style={{ minWidth: "8rem" }} bodyStyle={{ textAlign: 'center' }} />
                <Column field="index_name" header="Tên chỉ số" style={{ minWidth: "10rem" }} bodyStyle={{ textAlign: 'center' }} />
                <Column field="alias" header="Tên viết tắt" style={{ minWidth: "8rem" }} bodyStyle={{ textAlign: 'center' }} />
                <Column body={actionBodyTemplate} header="Thao tác" style={{ minWidth: "10rem", textAlign: "center" }} bodyStyle={{ textAlign: 'center' }} />
            </DataTable>

            <TestIndexForm
                onSuccess={(newItemId?: string) => editMode ? handleEditSuccess() : handleAddSuccess(newItemId || '')}
                formData={formData}
                formErrors={formErrors}
                isSubmitting={isSubmitting}
                dialogVisible={dialogVisible}
                editMode={editMode}
                setDialogVisible={setDialogVisible}
                handleInputChange={handleInputChange}
                handleSubmit={handleWrappedSubmit}
            />
        </>
    );
};

export default TestIndexTable; 