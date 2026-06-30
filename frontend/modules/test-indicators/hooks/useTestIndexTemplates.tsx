import React from "react";
import GenericButton from "@/layout/components/GenericButton";
import { Permissions } from "@/enums/permissions.enums";
import { TestIndex } from "@/modules/master-data/types/test-indicators";
import { STATUS_OPTIONS } from "../constants/test-indicators-constants";

interface UseTestIndexTemplatesProps {
    openEditDialog: (rowData: TestIndex) => void;
    handleDelete: (rowData: TestIndex) => void;
}

export const useTestIndexTemplates = ({
    openEditDialog,
    handleDelete
}: UseTestIndexTemplatesProps) => {

    const valueTypeTemplate = (rowData: TestIndex) => {
        const option = STATUS_OPTIONS.find((opt: any) => opt.value === rowData.value_type);
        return option ? option.label : '';
    };

    const normalValueTemplate = (rowData: TestIndex, { field }: { field: 'man' | 'woman' | 'baby' }) => {
        return rowData.normal_values[field] || '-';
    };

    const actionBodyTemplate = (rowData: TestIndex) => {
        const confirmDelete = (rowData: TestIndex): void => {
            handleDelete(rowData);
        };

        return (
            <div className="flex gap-2 justify-center items-center">
                <GenericButton
                    icon="pi pi-pencil"
                    className="p-button-rounded p-button-text"
                    onClick={() => openEditDialog(rowData)}
                    permissions={[Permissions.EDIT_TEST_INDEX]}
                />
                <GenericButton
                    icon="pi pi-trash"
                    className="p-button-rounded p-button-text p-button-danger"
                    onClick={() => confirmDelete(rowData)}
                    permissions={[Permissions.DELETE_TEST_INDEX]}
                />
            </div>
        );
    };

    return {
        valueTypeTemplate,
        normalValueTemplate,
        actionBodyTemplate
    };
}; 