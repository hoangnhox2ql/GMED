// TestIndexForm.jsx
import React from 'react';
import { InputText } from 'primereact/inputtext';
import { Dialog } from 'primereact/dialog';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from '@/enums/permissions.enums';
import { FormData, FormErrors, FormDataKey } from '@/modules/master-data/types/test-index-form';

interface TestIndexFormProps {
    onSuccess: (newItemId?: string) => void;
    formData: FormData;
    formErrors: FormErrors;
    isSubmitting: boolean;
    dialogVisible: boolean;
    editMode: boolean;
    setDialogVisible: (visible: boolean) => void;
    handleInputChange: (key: FormDataKey, value: any) => void;
    handleSubmit: (onSuccess: (response?: any) => void) => void;
    resetForm?: () => void;
}

const TestIndexForm: React.FC<TestIndexFormProps> = ({
    onSuccess,
    formData,
    formErrors,
    isSubmitting,
    dialogVisible,
    editMode,
    setDialogVisible,
    handleInputChange,
    handleSubmit,
    resetForm
}) => {
    const renderFooter = () => {
        return (
            <div>
                <GenericButton
                    label="Quay lại"
                    icon="pi pi-times"
                    onClick={() => setDialogVisible(false)}
                    className="p-button-outlined"
                    severity="danger"
                />
                <GenericButton
                    label={editMode ? "Lưu" : "Thêm mới"}
                    icon="pi pi-check"
                    onClick={() => handleSubmit(onSuccess)}
                    loading={isSubmitting}
                    disabled={isSubmitting}
                    permissions={[editMode ? Permissions.EDIT_TEST_INDEX : Permissions.ADD_TEST_INDEX]}
                />
            </div>
        );
    };

    return (
        <Dialog
            visible={dialogVisible}
            style={{ width: '50vw', maxWidth: '600px' }}
            header={editMode ? "Chỉnh sửa chỉ số xét nghiệm" : "Thêm chỉ số xét nghiệm mới"}
            modal
            className="p-fluid"
            footer={renderFooter()}
            onHide={() => setDialogVisible(false)}
        >
            <div style={{ padding: '0px' }}>
                <div className="p-fluid formgrid grid" style={{ padding: '20px' }}>
                    <div className="field col-12">
                        <label htmlFor="test_index_code">Mã chỉ số<span className="text-red-500">*</span>:</label>
                        <InputText
                            id="test_index_code"
                            placeholder="Nhập mã chỉ số"
                            value={formData.test_index_code}
                            onChange={(e) => handleInputChange('test_index_code', e.target.value)}
                            className={formErrors.test_index_code ? 'p-invalid' : ''}
                        />
                        {formErrors.test_index_code && <small className="p-error">{formErrors.test_index_code}</small>}
                    </div>

                    <div className="field col-12">
                        <label htmlFor="index_name">Tên chỉ số<span className="text-red-500">*</span>:</label>
                        <InputText
                            id="index_name"
                            placeholder="Nhập tên chỉ số"
                            value={formData.index_name}
                            onChange={(e) => handleInputChange('index_name', e.target.value)}
                            className={formErrors.index_name ? 'p-invalid' : ''}
                        />
                        {formErrors.index_name && <small className="p-error">{formErrors.index_name}</small>}
                    </div>

                    <div className="field col-12">
                        <label htmlFor="alias">Tên viết tắt:</label>
                        <InputText
                            id="alias"
                            placeholder="Nhập tên viết tắt"
                            value={formData.alias}
                            onChange={(e) => handleInputChange('alias', e.target.value)}
                            className={formErrors.alias ? 'p-invalid' : ''}
                        />
                        {formErrors.alias && <small className="p-error">{formErrors.alias}</small>}
                    </div>
                </div>
            </div>
        </Dialog>
    );
};

export default TestIndexForm;