export const validateNewKey = (value: number | null): string => {
    if (value === null || value === undefined) return 'Số khóa cần tạo là bắt buộc';
    if (value <= 0) return 'Số khóa phải lớn hơn 0';
    if (value > 20) return 'Số khóa phải nhỏ hơn hoặc bằng 20';
    return '';
};

export const validateRenewDays = (value: number | null): string => {
    if (value === null || value === undefined) return 'Số ngày gia hạn là bắt buộc';
    if (value <= 0) return 'Số ngày gia hạn phải lớn hơn 0';
    if (value > 365) return 'Số ngày gia hạn phải nhỏ hơn hoặc bằng 365';
    return '';
};
