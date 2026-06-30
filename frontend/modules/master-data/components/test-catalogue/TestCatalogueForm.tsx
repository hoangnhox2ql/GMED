import { useState, useEffect } from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Checkbox } from 'primereact/checkbox';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from '@/enums/permissions.enums';
import { FormData } from '@/modules/master-data/types/test-catalogue';
import { getPublicSystemConfig } from '@/modules/config/api/ConfigApi';

interface TestCatalogueFormProps {
    visible: boolean;
    onHide: () => void;
    onSubmit: () => void;
    formData: FormData;
    formErrors: Partial<FormData>;
    onInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement> | { target: { name: string; value: any } }) => void;
    editMode: boolean;
}

export const TestCatalogueForm: React.FC<TestCatalogueFormProps> = ({
    visible,
    onHide,
    onSubmit,
    formData,
    formErrors,
    onInputChange,
    editMode
}) => {
    const [categoryPrefix, setCategoryPrefix] = useState<string>('CAT');

    // Fetch the current category prefix when the form becomes visible
    useEffect(() => {
        if (visible) {
            const fetchCategoryPrefix = async () => {
                try {
                    const config = await getPublicSystemConfig(true);
                    if (config && config.categoryPrefix) {
                        setCategoryPrefix(config.categoryPrefix);
                    }
                } catch (error) {
                    console.error('Error fetching category prefix:', error);
                }
            };

            fetchCategoryPrefix();
        }
    }, [visible]);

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
                    permissions={[editMode ? Permissions.EDIT_TEST_CATALOGUE : Permissions.ADD_TEST_CATALOGUE]}
                />
            </div>
        );
    };

    return (
        <Dialog
            visible={visible}
            style={{ width: '450px' }}
            header={editMode ? "Sửa danh mục dịch vụ" : "Thêm danh mục mới"}
            modal
            className="p-fluid"
            footer={renderFooter()}
            onHide={onHide}
        >
            <div className="field">
                <label htmlFor="test_catalogue_code">Mã danh mục</label>
                <InputText
                    id="test_catalogue_code"
                    name="test_catalogue_code"
                    value={formData.test_catalogue_code}
                    onChange={onInputChange}
                    className={formErrors.test_catalogue_code ? 'p-invalid' : ''}
                    placeholder={`Để trống để hệ thống tự sinh mã theo định dạng ${categoryPrefix}_00001`}
                />
                {formErrors.test_catalogue_code && <small className="p-error">{formErrors.test_catalogue_code}</small>}
            </div>
            <div className="field">
                <label htmlFor="test_catalogue_name">Tên danh mục <span className="text-red-500">*</span></label>
                <InputText
                    id="test_catalogue_name"
                    name="test_catalogue_name"
                    value={formData.test_catalogue_name}
                    onChange={onInputChange}
                    className={formErrors.test_catalogue_name ? 'p-invalid' : ''}
                />
                {formErrors.test_catalogue_name && <small className="p-error">{formErrors.test_catalogue_name}</small>}
            </div>
            <div className="field">
                <label htmlFor="description">Mô tả</label>
                <InputTextarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={onInputChange}
                    rows={5}
                    className={formErrors.description ? 'p-invalid' : ''}
                />
                {formErrors.description && <small className="p-error">{formErrors.description}</small>}
            </div>
            <div className="field">
                <div className="flex align-items-center">
                    <Checkbox
                        inputId="status"
                        name="status"
                        checked={formData.status || false}
                        onChange={(e) => onInputChange({
                            target: {
                                name: 'status',
                                value: e.checked
                            }
                        })}
                    />
                    <label htmlFor="status" className="ml-2">Kích hoạt hoạt động</label>
                </div>
            </div>
        </Dialog>
    );
};