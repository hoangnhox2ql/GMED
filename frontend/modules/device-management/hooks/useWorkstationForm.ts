import { useState, useCallback } from 'react';
import { WorkstationStatus } from '@/modules/device-management/enums/workstation.enum';
import { WorkstationData } from '@/modules/device-management/types/workstation.types';

interface FormData {
    name: string;
    workstation_link: string;
    status: number;
}

export const useWorkstationForm = (initialData?: WorkstationData) => {
    const [formData, setFormData] = useState<FormData>({
        name: initialData?.name || '',
        workstation_link: initialData?.workstation_link || '',
        status: initialData ? parseInt(String(initialData.status)) : WorkstationStatus.ACTIVE
    });
    const [formErrors, setFormErrors] = useState<Partial<FormData>>({});

    const handleInputChange = useCallback((key: keyof FormData, value: any) => {
        setFormData(prev => ({
            ...prev,
            [key]: value
        }));
        if (formErrors[key]) {
            setFormErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[key];
                return newErrors;
            });
        }
    }, [formErrors]);

    const validateForm = useCallback((): boolean => {
        const errors: Partial<FormData> = {};
        if (!formData.name) {
            errors.name = 'Tên máy trạm là bắt buộc';
        }
        if (!formData.workstation_link) {
            errors.workstation_link = 'Đường dẫn là bắt buộc';
        }
        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    }, [formData]);

    return {
        formData,
        formErrors,
        handleInputChange,
        validateForm
    };
};
