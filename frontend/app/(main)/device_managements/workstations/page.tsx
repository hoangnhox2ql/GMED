"use client";
import React from "react";
import { BreadCrumb } from "primereact/breadcrumb";
import ConfirmDialogComponent from "@/layout/components/ConfirmDialogComponent";
import { HighlightStyles } from "@/layout/components/RowHighlightEffects";

import { PAGE_NAME, BREADCRUMB_HOME, BREADCRUMB_ITEMS } from "@/modules/device-management/constants/workstation.constant";
import { WorkstationTable } from "@/modules/device-management/components/workstation/WorkstationTable";
import { WorkstationForm } from "@/modules/device-management/components/workstation/WorkstationForm";
import { useWorkstation } from "@/modules/device-management/hooks/useWorkstation";
import { WorkstationData } from "@/modules/device-management/types/workstation.types";

const Page: React.FC = () => {
    const {
        workstations,
        loading,
        totalRecords,
        lazyParams,
        searchValue,
        setSearchValue,
        selectedStatus,
        setSelectedStatus,
        editDialogVisible,
        editingWorkstation,
        setEditDialogVisible,
        handleEdit,
        handleDelete,
        handleToggleStatus,
        handleSearchButtonClick,
        handleResetFilters,
        getRowClassName,
        onPage,
        onSort,
        loadWorkstations
    } = useWorkstation();

    const rowClassName = (data: WorkstationData) => {
        return getRowClassName(data._id);
    };

    return (
        <div className="main-layout">
            <ConfirmDialogComponent />
            <HighlightStyles />
            <BreadCrumb home={BREADCRUMB_HOME} model={BREADCRUMB_ITEMS} />

            <div className="card p-3">
                <div className="card-header">
                    <div className="card-icon pi pi-desktop"></div>
                    <span className="card-title">{PAGE_NAME}</span>
                </div>
                <div className="card-body">

                    <WorkstationTable
                        workstations={workstations}
                        loading={loading}
                        totalRecords={totalRecords}
                        lazyParams={lazyParams}
                        searchValue={searchValue}
                        selectedStatus={selectedStatus}
                        setSelectedStatus={setSelectedStatus}
                        onPage={onPage}
                        onSort={onSort}
                        setSearchValue={setSearchValue}
                        onSearch={handleSearchButtonClick}
                        onReset={handleResetFilters}
                        onAdd={() => setEditDialogVisible(true)}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        onToggleStatus={handleToggleStatus}
                        getRowClassName={rowClassName}
                        rowsPerPageOptions={[5, 10, 20, 50, 100]}
                    />

                    {editDialogVisible &&
                        <WorkstationForm
                            visible={editDialogVisible}
                            onHide={() => setEditDialogVisible(false)}
                            workstation={editingWorkstation!}
                            onSuccess={() => {
                                setEditDialogVisible(false);
                                loadWorkstations();
                            }}
                        />
                    }
                </div>
            </div>
        </div>
    );
};

export default Page;