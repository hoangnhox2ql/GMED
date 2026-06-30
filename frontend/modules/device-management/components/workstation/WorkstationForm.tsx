import { memo, useCallback } from 'react';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import { Permissions } from '@/enums/permissions.enums';
import { WorkstationStatus } from '@/modules/device-management/enums/workstation.enum';
import GenericButton from '@/layout/components/GenericButton';
import { UpdateWorkstation, CreateWorkstation } from '@/modules/device-management/api/WorkstationApi';
import { useWorkstationForm } from '@/modules/device-management/hooks/useWorkstationForm';
import { WorkstationData } from '@/modules/device-management/types/workstation.types';
import { showSuccess } from '@/modules/admin/api/globalToast';

const STATUS_OPTIONS = [
    { label: 'Hoạt động', value: WorkstationStatus.ACTIVE },
    { label: 'Không hoạt động', value: WorkstationStatus.INACTIVE },
    { label: 'Đang chờ', value: WorkstationStatus.PENDING }
];

interface WorkstationFormProps {
    visible: boolean;
    onHide: () => void;
    workstation?: WorkstationData;
    onSuccess?: () => void;
}

export const WorkstationForm = memo(({
    visible,
    onHide,
    workstation,
    onSuccess
}: WorkstationFormProps) => {
    const {
        formData,
        formErrors,
        handleInputChange,
        validateForm
    } = useWorkstationForm(workstation);

    const handleSubmit = useCallback(async () => {
        if (!validateForm()) {
            return;
        }

        try {
            let result;
            if (workstation) {
                result = await UpdateWorkstation(workstation._id, formData);
            } else {
                result = await CreateWorkstation(formData);
            }

            if (result?.success) {
                showSuccess(result.message || `${workstation ? 'Cập nhật' : 'Thêm mới'} máy trạm thành công`, 'Thành công', { life: 3000 });
                onSuccess?.();
                onHide();
            } else {
                throw new Error(result?.message || 'Có lỗi xảy ra');
            }
        } catch (error) {
            console.error('Lỗi khi xử lý máy trạm:', error);
        }
    }, [formData, workstation, validateForm, onSuccess, onHide]);

    const renderFooter = useCallback(() => (
        <div className="flex gap-2 justify-end">
            <GenericButton
                label="Quay lại"
                icon="pi pi-times"
                onClick={onHide}
                className="p-button-outlined"
                severity="danger"
            />
            <GenericButton
                label={workstation ? 'Cập nhật' : 'Thêm mới'}
                icon="pi pi-check"
                onClick={handleSubmit}
                className="p-button-outlined"
                permissions={[workstation ? Permissions.EDIT_WORKSTATION : Permissions.ADD_WORKSTATION]}
            />
        </div>
    ), [workstation, handleSubmit, onHide]);

    return (
        <Dialog
            header={workstation ? 'Sửa máy trạm' : 'Thêm mới máy trạm'}
            visible={visible}
            onHide={onHide}
            modal
            className="p-fluid"
            footer={renderFooter()}
        >
            <div className="field">
                <label htmlFor="name" className="required">Tên máy trạm <span className="text-red-500">*</span></label>
                <InputText
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    className={formErrors.name ? 'p-invalid' : ''}
                />
                {formErrors.name && <small className="p-error">{formErrors.name}</small>}
            </div>

            <div className="field">
                <label htmlFor="workstation_link">Đường dẫn <span className="text-red-500">*</span></label>
                <InputText
                    id="workstation_link"
                    value={formData.workstation_link}
                    onChange={(e) => handleInputChange('workstation_link', e.target.value)}
                    className={formErrors.workstation_link ? 'p-invalid' : ''}
                />
                {formErrors.workstation_link && <small className="p-error">{formErrors.workstation_link}</small>}
            </div>

            {/* <div className="field">
                <label htmlFor="status">Trạng thái</label>
                <Dropdown
                    id="status"
                    value={formData.status}
                    options={STATUS_OPTIONS}
                    onChange={(e) => handleInputChange('status', e.value)}
                />
            </div> */}
        </Dialog>
    );
});

WorkstationForm.displayName = 'WorkstationForm';