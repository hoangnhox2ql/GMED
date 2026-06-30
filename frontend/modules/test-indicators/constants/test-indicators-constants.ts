import { MenuItem } from 'primereact/menuitem';

// Page configuration
export const PAGE_NAME = 'Quản lý chỉ số xét nghiệm';

// Breadcrumb configuration
export const BREADCRUMB_HOME: MenuItem = {
    icon: 'pi pi-home',
    url: '/'
};

export const BREADCRUMB_ITEMS: MenuItem[] = [
    {
        label: 'Quản lý danh mục',
        icon: 'pi pi-cog'
    },
    {
        label: 'Chỉ số xét nghiệm',
        icon: 'pi pi-th-large'
    }
];

// Status options for value types
export const STATUS_OPTIONS = [
    { label: 'Số', value: 'number' },
    { label: 'Văn bản', value: 'text' },
    { label: 'Lựa chọn', value: 'select' },
    { label: 'Đúng/Sai', value: 'boolean' }
];

// Form validation messages
export const VALIDATION_MESSAGES = {
    REQUIRED: 'Trường này là bắt buộc',
    INVALID_FORMAT: 'Định dạng không hợp lệ',
    MIN_LENGTH: 'Độ dài tối thiểu là {0} ký tự',
    MAX_LENGTH: 'Độ dài tối đa là {0} ký tự',
    DUPLICATE_CODE: 'Mã chỉ số đã tồn tại',
    DUPLICATE_NAME: 'Tên chỉ số đã tồn tại'
};

// API endpoints - using the existing master-data endpoints
export const API_ENDPOINTS = {
    TEST_INDICATORS: '/api/test-indicators',
    SEARCH: '/api/test-indicators/search',
    VALIDATE: '/api/test-indicators/validate'
};

// Table configuration
export const TABLE_CONFIG = {
    DEFAULT_PAGE_SIZE: 10,
    PAGE_SIZE_OPTIONS: [5, 10, 20, 50, 100],
    SORT_ORDER: {
        ASC: 1,
        DESC: -1
    }
};

// Form field configurations
export const FORM_FIELDS = {
    TEST_INDEX_CODE: {
        name: 'test_index_code',
        label: 'Mã chỉ số',
        placeholder: 'Nhập mã chỉ số',
        maxLength: 50,
        required: true
    },
    INDEX_NAME: {
        name: 'index_name',
        label: 'Tên chỉ số',
        placeholder: 'Nhập tên chỉ số',
        maxLength: 255,
        required: true
    },
    ALIAS: {
        name: 'alias',
        label: 'Tên viết tắt',
        placeholder: 'Nhập tên viết tắt',
        maxLength: 50,
        required: false
    },
    VALUE_TYPE: {
        name: 'value_type',
        label: 'Loại giá trị',
        placeholder: 'Chọn loại giá trị',
        required: true,
        options: STATUS_OPTIONS
    },
    NORMAL_VALUES: {
        MAN: {
            name: 'normal_values.man',
            label: 'Giá trị bình thường (Nam)',
            placeholder: 'Nhập giá trị bình thường cho nam'
        },
        WOMAN: {
            name: 'normal_values.woman',
            label: 'Giá trị bình thường (Nữ)',
            placeholder: 'Nhập giá trị bình thường cho nữ'
        },
        BABY: {
            name: 'normal_values.baby',
            label: 'Giá trị bình thường (Trẻ em)',
            placeholder: 'Nhập giá trị bình thường cho trẻ em'
        }
    }
};

// Toast messages
export const TOAST_MESSAGES = {
    SUCCESS: {
        CREATE: {
            severity: 'success',
            summary: 'Thành công',
            detail: 'Thêm chỉ số xét nghiệm thành công',
            life: 3000
        },
        UPDATE: {
            severity: 'success',
            summary: 'Thành công',
            detail: 'Cập nhật chỉ số xét nghiệm thành công',
            life: 3000
        },
        DELETE: {
            severity: 'success',
            summary: 'Thành công',
            detail: 'Xóa chỉ số xét nghiệm thành công',
            life: 3000
        }
    },
    ERROR: {
        CREATE: {
            severity: 'error',
            summary: 'Lỗi',
            detail: 'Không thể thêm chỉ số xét nghiệm',
            life: 3000
        },
        UPDATE: {
            severity: 'error',
            summary: 'Lỗi',
            detail: 'Không thể cập nhật chỉ số xét nghiệm',
            life: 3000
        },
        DELETE: {
            severity: 'error',
            summary: 'Lỗi',
            detail: 'Không thể xóa chỉ số xét nghiệm',
            life: 3000
        },
        FETCH: {
            severity: 'error',
            summary: 'Lỗi',
            detail: 'Không thể tải danh sách chỉ số xét nghiệm',
            life: 3000
        }
    }
};
