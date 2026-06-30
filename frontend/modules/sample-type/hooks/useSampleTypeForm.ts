import { useState } from 'react';
import { FormData, SampleTypeFormErrors } from '@/modules/sample-type/types';

export const useSampleTypeForm = (initialData?: FormData) => {
    const [formData, setFormData] = useState<FormData>(
        initialData || {
            sample_type_code: '',
            type_name: '',
            storage_conditions: ''
        }
    );
    const [errors, setErrors] = useState<SampleTypeFormErrors>({});

    const handleInputChange = (field: keyof FormData, value: string) => {
        setFormData((prev) => ({
            ...prev,
            [field]: value
        }));

        // Clear error when user types
        if (errors[field]) {
            setErrors((prev) => ({
                ...prev,
                [field]: undefined
            }));
        }
    };

    const validate = (): boolean => {
        const newErrors: SampleTypeFormErrors = {};
        if (!formData.sample_type_code.trim()) {
            newErrors.sample_type_code = 'Mã danh mục mẫu không được để trống';
        }
        if (!formData.type_name.trim()) {
            newErrors.type_name = 'Tên danh mục mẫu không được để trống';
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const resetForm = (data?: FormData) => {
        setFormData(
            data || {
                sample_type_code: '',
                type_name: '',
                storage_conditions: ''
            }
        );
        setErrors({});
    };

    return {
        formData,
        errors,
        handleInputChange,
        validate,
        resetForm
    };
};
