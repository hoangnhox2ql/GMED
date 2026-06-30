'use client';
import React, { useState, useEffect } from 'react';
import { DataTable, SortOrder } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { BreadCrumb } from 'primereact/breadcrumb';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from '@/enums/permissions.enums';
import ConfirmDialogComponent, { showDeleteConfirmation } from '@/layout/components/ConfirmDialogComponent';
import { useRowHighlightEffects, ActionType, HighlightStyles } from "@/layout/components/RowHighlightEffects";
import { TableHeader } from '@/modules/master-data/components/shared/TableHeader';
import { useSampleTypes, useSampleTypeForm } from '@/modules/sample-type/hooks';
import { SampleTypeForm } from '@/modules/sample-type/components';
import { sampleTypeService } from '@/modules/sample-type/services';
import { showSuccess } from '@/modules/admin/api/globalToast';
import {
    SampleType,
    BREADCRUMB_HOME,
    BREADCRUMB_ITEMS,
    PAGE_NAME,
    INITIAL_LAZY_PARAMS
} from '@/modules/sample-type';

const SampleTypeTable: React.FC = () => {
    const {
        sampleTypes,
        loading,
        totalRecords,
        lazyParams,
        setLazyParams,
        searchValue,
        setSearchValue,
        onPage,
        onSort,
        loadSampleTypes
    } = useSampleTypes();

    const { formData, errors, handleInputChange, validate, resetForm } = useSampleTypeForm();

    // Dialog states
    const [dialogVisible, setDialogVisible] = useState<boolean>(false);
    const [editMode, setEditMode] = useState<boolean>(false);
    const [selectedSampleType, setSelectedSampleType] = useState<SampleType | null>(null);
    const [submitting, setSubmitting] = useState<boolean>(false);

    // Use the row highlight effects hook
    const {
        addChangedItem,
        addDeletingItem,
        removeDeletingItem,
        getRowClassName
    } = useRowHighlightEffects();

    useEffect(() => {
        loadSampleTypes();
    }, [lazyParams]);

    // Template cho cột thao tác
    const actionBodyTemplate = (rowData: SampleType): JSX.Element => {
        return (
            <div style={{ display: 'flex', gap: '10px' }}>
                <GenericButton
                    icon="pi pi-pencil"
                    rounded
                    text
                    onClick={() => handleEdit(rowData)}
                    permissions={[Permissions.EDIT_SAMPLE_TYPE]}
                />
                <GenericButton
                    icon="pi pi-trash"
                    rounded
                    text
                    severity='danger'
                    onClick={() => confirmDelete(rowData)}
                    permissions={[Permissions.DELETE_SAMPLE_TYPE]}
                />
            </div>
        );
    };

    const handleEdit = (sampleType: SampleType): void => {
        setSelectedSampleType(sampleType);
        resetForm({
            sample_type_code: sampleType.sample_type_code,
            type_name: sampleType.type_name,
            storage_conditions: sampleType.storage_conditions
        });
        setEditMode(true);
        setDialogVisible(true);
    };

    const confirmDelete = (sampleType: SampleType): void => {
        showDeleteConfirmation(
            `danh mục mẫu "${sampleType.type_name}"`,
            () => deleteSampleType(sampleType)
        );
    };

    const deleteSampleType = async (sampleType: SampleType): Promise<void> => {
        try {
            const deletedId = sampleType._id;

            addDeletingItem(deletedId);
            addChangedItem(deletedId, ActionType.DELETED);

            await new Promise(resolve => setTimeout(resolve, 800));

            await sampleTypeService.deleteSampleType(deletedId);
            await loadSampleTypes();

            removeDeletingItem(deletedId);

            showSuccess('Đã xóa danh mục mẫu', 'Thành công', { life: 3000 });
        } catch (error) {
            console.error('Lỗi khi xóa:', error);
            removeDeletingItem(sampleType._id);
        }
    };

    const handleAddNew = (): void => {
        setSelectedSampleType(null);
        resetForm();
        setEditMode(false);
        setDialogVisible(true);
    };

    const handleSubmit = async (): Promise<void> => {
        if (!validate()) {
            return;
        }

        try {
            setSubmitting(true);

            if (editMode && selectedSampleType) {
                await sampleTypeService.updateSampleType(selectedSampleType._id, formData);
                addChangedItem(selectedSampleType._id, ActionType.EDITED);

                showSuccess('Đã cập nhật danh mục mẫu', 'Thành công', { life: 3000 });
            } else {
                await sampleTypeService.createSampleType(formData);

                showSuccess('Đã thêm danh mục mẫu mới', 'Thành công', { life: 3000 });
            }

            setDialogVisible(false);
            loadSampleTypes();
        } catch (error) {
            console.error('Lỗi khi thêm/cập nhật danh mục mẫu:', error);
        } finally {
            setSubmitting(false);
        }
    };

    const handleSearchInput = (value: string): void => {
        setSearchValue(value);
    };

    const handleSearchButtonClick = (): void => {
        setLazyParams(prev => ({
            ...prev,
            first: INITIAL_LAZY_PARAMS.first,
            page: INITIAL_LAZY_PARAMS.page
        }));
        loadSampleTypes();
    };

    const handleResetFilters = (): void => {
        setSearchValue('');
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
        loadSampleTypes();
    };

    const rowClassName = (data: SampleType) => {
        return getRowClassName(data._id);
    };

    return (
        <>
            <ConfirmDialogComponent />
            <HighlightStyles />



            <DataTable
                value={sampleTypes}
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
                showGridlines
                header={
                    <TableHeader
                        filters={[
                            {
                                key: 'search',
                                value: searchValue,
                                setValue: handleSearchInput,
                                type: 'search',
                                placeholder: 'Tìm kiếm...',
                                tooltip: 'Tìm kiếm theo mã hoặc tên danh mục mẫu',
                                options: []
                            }
                        ]}
                        onSearch={handleSearchButtonClick}
                        onReset={handleResetFilters}
                        onAdd={handleAddNew}
                        addButtonLabel="Thêm danh mục mẫu"
                        addPermissions={[Permissions.ADD_SAMPLE_TYPE]}
                    />
                }
            >
                <Column field="sample_type_code" header="Mã danh mục mẫu" sortable style={{ minWidth: '10rem' }} />
                <Column field="type_name" header="Tên danh mục mẫu" sortable style={{ minWidth: '15rem' }} />
                <Column field="storage_conditions" header="Điều kiện bảo quản" style={{ minWidth: '15rem' }} />
                <Column body={actionBodyTemplate} header="Thao tác" style={{ minWidth: '10rem', textAlign: 'center' }} />
            </DataTable>

            <SampleTypeForm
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

export default SampleTypeTable; 