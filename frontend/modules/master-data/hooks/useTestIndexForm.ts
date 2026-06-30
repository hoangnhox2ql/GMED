import { useState } from 'react';
import { api } from '@/modules/admin/api/api';
import { showSuccess } from '@/modules/admin/api/globalToast';
import { TestIndex } from '@/modules/master-data/types/test-indicators';
import { FormData, FormErrors, FormDataKey } from '@/modules/master-data/types/test-index-form';
import { API_ENDPOINTS } from '@/modules/master-data/constants/api_endpoint';

export const useTestIndexForm = () => {
    const [formData, setFormData] = useState<FormData>({
        test_index_code: '',
        index_name: '',
        alias: ''
    });
    const [formErrors, setFormErrors] = useState<FormErrors>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [dialogVisible, setDialogVisible] = useState(false);

    // Custom setter for dialogVisible that also clears form errors when dialog is closed
    const setDialogVisibleWithReset = (visible: boolean) => {
        setDialogVisible(visible);
        // Clear form errors when dialog is closed
        if (!visible) {
            setFormErrors({});
        }
    };
    const [editMode, setEditMode] = useState(false);

    const validateForm = (): boolean => {
        const errors: FormErrors = {};

        if (!formData.test_index_code) {
            errors.test_index_code = 'Mã chỉ số không được để trống';
        }

        if (!formData.index_name) {
            errors.index_name = 'Tên chỉ số không được để trống';
        }

        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleInputChange = (key: FormDataKey, value: any) => {
        setFormData((prev) => ({
            ...prev,
            [key]: value
        }));

        // Clear error when user starts typing
        if (formErrors[key]) {
            setFormErrors((prev) => {
                const newErrors = { ...prev };
                delete newErrors[key];
                return newErrors;
            });
        }
    };

    const handleSubmit = async (onSuccess: (response?: any) => void) => {
        if (!validateForm()) {
            return;
        }

        setIsSubmitting(true);

        try {
            let response;
            if (editMode) {
                // Update existing item
                response = await api.put(
                    `${API_ENDPOINTS.TEST_INDICATORS}/${formData._id}`,
                    {
                        test_index_code: formData.test_index_code,
                        index_name: formData.index_name,
                        alias: formData.alias
                    },
                    {
                        headers: {
                            'Content-Type': 'application/json'
                        }
                    }
                );

                showSuccess('Đã cập nhật chỉ số xét nghiệm', 'Thành công');
            } else {
                // Create new item
                response = await api.post(
                    API_ENDPOINTS.TEST_INDICATORS,
                    {
                        test_index_code: formData.test_index_code,
                        index_name: formData.index_name,
                        alias: formData.alias
                    },
                    {
                        headers: {
                            'Content-Type': 'application/json'
                        }
                    }
                );

                showSuccess('Đã thêm chỉ số xét nghiệm mới', 'Thành công');
            }

            setDialogVisible(false);
            onSuccess(response);
        } catch (error: any) {
            // API-error toast removed: the axios interceptor auto-shows the backend message.
            console.error('Lỗi khi lưu chỉ số xét nghiệm:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetForm = () => {
        setFormData({
            test_index_code: '',
            index_name: '',
            alias: ''
        });
        setFormErrors({});
        setEditMode(false);
        setDialogVisible(false);
    };

    const openEditDialog = (testIndex: TestIndex) => {
        setFormData({
            _id: testIndex._id,
            test_index_code: testIndex.test_index_code,
            index_name: testIndex.index_name,
            alias: testIndex.alias || ''
        });
        setFormErrors({});
        setEditMode(true);
        setDialogVisible(true);
    };

    const openCreateDialog = () => {
        resetForm();
        setEditMode(false);
        setDialogVisible(true);
    };

    return {
        formData,
        formErrors,
        isSubmitting,
        dialogVisible,
        editMode,
        setDialogVisible: setDialogVisibleWithReset,
        handleInputChange,
        handleSubmit,
        openEditDialog,
        openCreateDialog,
        resetForm
    };
};
