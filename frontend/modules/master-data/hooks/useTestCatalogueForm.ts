import { useState } from 'react';
import { FormData } from '@/modules/master-data/types/test-catalogue';

export const useTestCatalogueForm = (initialData?: FormData) => {
    const [formData, setFormData] = useState<FormData>(
        initialData || {
            test_catalogue_code: '',
            test_catalogue_name: '',
            description: '',
            status: true
        }
    );
    const [errors, setErrors] = useState<Partial<FormData>>({});

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement> | { target: { name: string; value: any } }) => {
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
        if (!formData.test_catalogue_name.trim()) {
            newErrors.test_catalogue_name = 'Tên danh mục không được để trống';
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const resetForm = (data?: FormData) => {
        setFormData(
            data || {
                test_catalogue_code: '',
                test_catalogue_name: '',
                description: '',
                status: true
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
