import { useRef } from 'react';
import { Toast } from 'primereact/toast';
import { UseToastReturn, ToastMessage } from '../types/report.types';

export const useToast = (): UseToastReturn & { toast: React.RefObject<Toast> } => {
    const toast = useRef<Toast>(null);

    const showToast = (message: ToastMessage) => {
        toast.current?.show({
            severity: message.severity,
            summary: message.summary,
            detail: message.detail,
            life: message.life || 3000
        });
    };

    const showSuccess = (message: string) => {
        showToast({
            severity: 'success',
            summary: 'Thành công',
            detail: message
        });
    };

    const showError = (message: string) => {
        showToast({
            severity: 'error',
            summary: 'Lỗi',
            detail: message
        });
    };

    const showInfo = (message: string) => {
        showToast({
            severity: 'info',
            summary: 'Thông tin',
            detail: message
        });
    };

    const showWarn = (message: string) => {
        showToast({
            severity: 'warn',
            summary: 'Cảnh báo',
            detail: message
        });
    };

    return {
        toast,
        showSuccess,
        showError,
        showInfo,
        showWarn
    };
};
