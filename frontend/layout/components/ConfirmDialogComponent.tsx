import React from 'react';
import { confirmDialog, ConfirmDialog } from 'primereact/confirmdialog';

// Type definitions for the component props
export interface ConfirmDialogOptions {
    message: string;
    header: string;
    acceptLabel?: string;
    rejectLabel?: string;
    icon?: string;
    acceptClassName?: string;
    rejectClassName?: string;
    accept?: () => void;
    reject?: () => void;
    acceptIcon?: string;
    rejectIcon?: string;
    className?: string;
    position?: 'top' | 'bottom' | 'left' | 'right' | 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    rtl?: boolean;
    closable?: boolean;
    dismissableMask?: boolean;
}

// Function to show a confirm dialog with the provided options
export const showConfirmDialog = (options: ConfirmDialogOptions) => {
    const defaultOptions: Partial<ConfirmDialogOptions> = {
        acceptLabel: 'Đồng ý',
        rejectLabel: 'Quay lại',
        icon: "pi pi-exclamation-triangle",
        acceptClassName: "p-button-danger p-button-outlined",
        rejectClassName: "p-button-outlined",
        reject: () => { }
    };

    // Merge default options with provided options
    const mergedOptions = { ...defaultOptions, ...options };

    confirmDialog(mergedOptions);
};

// Delete confirmation dialog helper
export const showDeleteConfirmation = (
    itemName: string,
    onConfirm: () => void,
    additionalOptions: Partial<ConfirmDialogOptions> = {}
) => {
    showConfirmDialog({
        message: `Bạn có chắc chắn muốn xóa ${itemName}?`,
        header: "Xác nhận xóa",
        acceptClassName: "p-button-danger p-button-outlined",
        accept: onConfirm,
        ...additionalOptions
    });
};

// Toggle status confirmation dialog helper
export const showToggleStatusConfirmation = (
    isActive: boolean | number,
    itemName: string,
    onConfirm: () => void,
    additionalOptions: Partial<ConfirmDialogOptions> = {}
) => {
    const isActiveBool = typeof isActive === 'number' ? isActive === 1 : isActive;
    showConfirmDialog({
        message: `Bạn có chắc chắn muốn ${isActiveBool ? "khóa" : "mở khóa"} ${itemName}?`,
        header: `Xác nhận ${isActiveBool ? "khóa" : "mở khóa"}`,
        acceptClassName: isActiveBool ? "p-button-danger p-button-outlined" : "p-button-success p-button-outlined",
        accept: onConfirm,
        ...additionalOptions
    });
};

// Generic confirmation dialog component that must be included once in your application
const ConfirmDialogComponent: React.FC = () => {
    return <ConfirmDialog />;
};

export default ConfirmDialogComponent; 