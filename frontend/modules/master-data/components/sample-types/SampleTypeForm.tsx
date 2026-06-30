import React from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from '@/enums/permissions.enums';
import { FormData } from '@/modules/master-data/types/sample-types';

interface SampleTypeFormProps {
    visible: boolean;
    onHide: () => void;
    onSubmit: () => void;
    formData: FormData;
    formErrors: Partial<FormData>;
    onInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    editMode: boolean;
}

const SampleTypeForm: React.FC<SampleTypeFormProps> = ({
    visible,
    onHide,
    onSubmit,
    formData,
    formErrors,
    onInputChange,
    editMode
}) => {
    const renderFooter = () => {
        return (
            <div>
                <GenericButton
                    label="Quay lại"
                    icon="pi pi-times"
                    onClick={onHide}
                    className="p-button-outlined"
                    severity="danger"
                />
                <GenericButton
                    label={editMode ? "Lưu" : "Thêm mới"}
                    icon="pi pi-check"
                    onClick={onSubmit}
                    className="p-button-outlined"
                    permissions={[editMode ? Permissions.EDIT_SAMPLE_TYPE : Permissions.ADD_SAMPLE_TYPE]}
                />
            </div>
        );
    };

    return (
        <Dialog
            visible={visible}
            style={{ width: '450px' }}
            header={editMode ? "Chỉnh sửa danh mục mẫu" : "Thêm danh mục mẫu mới"}
            modal
            className="p-fluid"
            footer={renderFooter()}
            onHide={onHide}
        >
            <div className="field">
                <label htmlFor="sample_type_code">Mã danh mục mẫu <span className="text-red-500">*</span></label>
                <InputText
                    id="sample_type_code"
                    name="sample_type_code"
                    value={formData.sample_type_code}
                    onChange={onInputChange}
                    className={formErrors.sample_type_code ? 'p-invalid' : ''}
                />
                {formErrors.sample_type_code && <small className="p-error">{formErrors.sample_type_code}</small>}
            </div>
            <div className="field">
                <label htmlFor="type_name">Tên danh mục mẫu <span className="text-red-500">*</span></label>
                <InputText
                    id="type_name"
                    name="type_name"
                    value={formData.type_name}
                    onChange={onInputChange}
                    className={formErrors.type_name ? 'p-invalid' : ''}
                />
                {formErrors.type_name && <small className="p-error">{formErrors.type_name}</small>}
            </div>
            <div className="field">
                <label htmlFor="storage_conditions">Điều kiện bảo quản</label>
                <InputText
                    id="storage_conditions"
                    name="storage_conditions"
                    value={formData.storage_conditions}
                    onChange={onInputChange}
                    className={formErrors.storage_conditions ? 'p-invalid' : ''}
                />
                {formErrors.storage_conditions && <small className="p-error">{formErrors.storage_conditions}</small>}
            </div>
        </Dialog>
    );
};

export default SampleTypeForm; 