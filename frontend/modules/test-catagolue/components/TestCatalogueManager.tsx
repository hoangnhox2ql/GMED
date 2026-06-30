"use client";
import React from "react";
import { DataTable, SortOrder } from "primereact/datatable";
import { Column } from "primereact/column";

import GenericButton from "@/layout/components/GenericButton";
import { Permissions } from "@/enums/permissions.enums";
import ConfirmDialogComponent from "@/layout/components/ConfirmDialogComponent";
import { HighlightStyles } from "@/layout/components/RowHighlightEffects";

import { TableHeader } from "@/modules/master-data/components/shared/TableHeader";
import { TestCatalogue } from "@/modules/master-data/types/test-catalogue";
import { TestCatalogueForm } from "@/modules/master-data/components/test-catalogue/TestCatalogueForm";
import { STATUS_OPTIONS } from "@/modules/master-data/constants/test-catalogue";

import { useTestCatalogueManager } from "../hooks/useTestCatalogueManager";
import { TestCatalogueManagerProps } from "../types/test-catalogue-manager";

const TestCatalogueManager: React.FC<TestCatalogueManagerProps> = () => {
    const {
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
    } = useTestCatalogueManager();

    const actionBodyTemplate = (rowData: TestCatalogue): JSX.Element => {
        return (
            <div style={{ display: "flex", gap: "10px" }}>
                <GenericButton
                    icon="pi pi-pencil"
                    rounded
                    text
                    onClick={() => handleEdit(rowData)}
                    permissions={[Permissions.EDIT_TEST_CATALOGUE]}
                />
                <GenericButton
                    icon="pi pi-trash"
                    severity="danger"
                    rounded
                    text
                    onClick={() => confirmDelete(rowData)}
                    permissions={[Permissions.DELETE_TEST_CATALOGUE]}
                />
                <GenericButton
                    icon={rowData.status ? "pi pi-lock" : "pi pi-lock-open"}
                    severity={rowData.status ? "warning" : "success"}
                    rounded
                    text
                    onClick={() => confirmToggleStatus(rowData)}
                    permissions={[Permissions.EDIT_TEST_CATALOGUE]}
                />
            </div>
        );
    };

    const statusBodyTemplate = (rowData: TestCatalogue): JSX.Element => {
        return (
            <span className={`status-badge status-${rowData.status ? "active" : "inactive"}`}>
                {rowData.status ? "Hoạt động" : "Không hoạt động"}
            </span>
        );
    };

    return (
        <>
            <ConfirmDialogComponent />

            {/* Use HighlightStyles component for styles */}
            <HighlightStyles />

            <DataTable
                value={testCatalogues}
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
                rowHover
                rowClassName={rowClassName}
                responsiveLayout="scroll"
                emptyMessage="Không tìm thấy dữ liệu"
                header={
                    <TableHeader
                        filters={[
                            {
                                key: 'search',
                                value: searchValue,
                                setValue: handleSearchInput,
                                type: 'search',
                                placeholder: 'Tìm kiếm...',
                                tooltip: 'Tìm kiếm theo mã hoặc tên danh mục',
                                options: [] // Required by interface but not used for search inputs
                            },
                            {
                                key: 'status',
                                value: selectedStatus,
                                setValue: setSelectedStatus,
                                options: STATUS_OPTIONS,
                                placeholder: 'Lọc trạng thái'
                            }
                        ]}
                        onSearch={handleSearchButtonClick}
                        onReset={handleResetFilters}
                        onAdd={handleAddNew}
                        addButtonLabel="Thêm mới danh mục dịch vụ"
                        addPermissions={[Permissions.ADD_TEST_CATALOGUE]}
                    />
                }
            >
                <Column field="test_catalogue_code" header="Mã danh mục" sortable style={{ minWidth: "10rem" }} />
                <Column field="test_catalogue_name" header="Tên danh mục" sortable style={{ minWidth: "15rem" }} />
                <Column field="description" header="Mô tả" style={{ minWidth: "20rem" }} />
                <Column field="status" header="Trạng thái" body={statusBodyTemplate} style={{ minWidth: "10rem" }} />
                <Column body={actionBodyTemplate} header="Thao tác" style={{ minWidth: "10rem", textAlign: "center" }} />
            </DataTable>

            <TestCatalogueForm
                visible={dialogVisible}
                onHide={() => setDialogVisible(false)}
                onSubmit={handleSubmit}
                formData={formData}
                formErrors={errors}
                onInputChange={handleInputChange}
                editMode={editMode}
            />
        </>
    );
};

export default TestCatalogueManager; 