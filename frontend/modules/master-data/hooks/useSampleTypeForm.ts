import { useState } from 'react';
import { FormData } from '@/modules/master-data/types/sample-types';

export const useSampleTypeForm = (initialData?: FormData) => {
    const [formData, setFormData] = useState<FormData>(
        initialData || {
            sample_type_code: '',
            type_name: '',
            storage_conditions: ''
        }
    );
    const [errors, setErrors] = useState<Partial<FormData>>({});

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value
        }));

        // Clear error when user types
        if (errors[name as keyof FormData]) {
            setErrors((prev) => ({
                ...prev,
                [name]: undefined
            }));
        }
    };

    const validate = () => {
        const newErrors: Partial<FormData> = {};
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
