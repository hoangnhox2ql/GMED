import { DeviceProtocol, DeviceStatus } from '@/modules/device-management/enums/device.enum';
import { BreadcrumbItem, DEFAULT_INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/base';
import { LazyParams } from '@/modules/master-data/types/base-types';

// API endpoints - using the existing master-data endpoints
export const API_ENDPOINTS = {
    ADD_DEVICE: '/device_managements/add-device',
    EDIT_DEVICE_INDICATORS: '/device_managements/edit-device-indicators',
    // Dynamic route placeholder; use `/device_managements/${id}/edit-device-info` in code
    EDIT_DEVICE_INFO: '/device_managements/[id]/edit-device-info',
    LIST_DEVICE: '/device_managements/list-device',
};

export const PAGE_TITLES = {
    PAGE_DEVICE_LIST: 'Quản lý kết nối thiết bị',
    PAGE_ADD_DEVICE: 'Thêm kết nối thiết bị xét nghiệm',
    PAGE_EDIT_DEVICE: 'Sửa thông tin kết nối thiết bị xét nghiệm',
};

export const BREADCRUMB_HOME: BreadcrumbItem = { icon: 'pi pi-home', url: '/' };

export const DEVICE_MANAGEMENT_BREADCRUMB_ITEMS: BreadcrumbItem[] = [
    {
        label: 'Quản lý máy trạm & thiết bị',
    }
];

export const LIST_DEVICE_BREADCRUMB_ITEMS: BreadcrumbItem[] = [
    ...DEVICE_MANAGEMENT_BREADCRUMB_ITEMS,
    {
        label: PAGE_TITLES.PAGE_DEVICE_LIST,
        url: API_ENDPOINTS.LIST_DEVICE
    }
];

export const ADD_DEVICE_BREADCRUMB_ITEMS: BreadcrumbItem[] = [
    ...LIST_DEVICE_BREADCRUMB_ITEMS,
    {
        label: PAGE_TITLES.PAGE_ADD_DEVICE,
        url: API_ENDPOINTS.ADD_DEVICE
    }
];

export const EDIT_DEVICE_BREADCRUMB_ITEMS: BreadcrumbItem[] = [
    ...LIST_DEVICE_BREADCRUMB_ITEMS,
    {
        label: PAGE_TITLES.PAGE_EDIT_DEVICE,
        url: API_ENDPOINTS.EDIT_DEVICE_INFO
    }
];

export const CONNECTION_TYPE_OPTIONS = [
    { label: 'TCP Client', value: DeviceProtocol.TCP_CLIENT },
    { label: 'TCP Server', value: DeviceProtocol.TCP_SERVER },
    { label: 'Serial', value: DeviceProtocol.SERIAL }
];

// Serial connection fixed option lists
export const DATABIT_OPTIONS = [
    { label: '7', value: '7' },
    { label: '8', value: '8' },
];

export const STOPBIT_OPTIONS = [
    { label: 'None', value: '0' },
    { label: 'One', value: '1' },
    { label: 'Two', value: '2' },
    { label: 'OnePointFive', value: '3' },
];

export const PARITY_OPTIONS = [
    { label: 'None', value: '0' },
    { label: 'Odd', value: '1' },
    { label: 'Even', value: '2' },
    { label: 'Mark', value: '3' },
    { label: 'Space', value: '4' },
];

export const DEVICE_FORM_LABELS = {
    ACTIVATE: 'Kích hoạt',
    BAUD_RATE: 'Baudrate',
    CONNECTION_TYPE: 'Loại kết nối',
    DATA_BITS: 'Databits',
    DEVICE_CODE: 'Mã thiết bị',
    DEVICE_NAME: 'Tên thiết bị',
    IP_ADDRESS: 'Địa chỉ IP thiết bị',
    PARITY: 'Parity',
    PORT: 'Port',
    SAMPLE_TYPE: 'Mẫu xét nghiệm',
    STOP_BITS: 'Stopbits',
    SUPPLIER: 'Hãng sản xuất',
    WORKSTATION: 'Máy trạm kết nối'
};

// Friendly field name mapping for validation keys; reuse DEVICE_FORM_LABELS to avoid hardcoding
export const FIELD_FRIENDLY_NAMES: Record<string, string> = {
    device_code: DEVICE_FORM_LABELS.DEVICE_CODE,
    device_name: DEVICE_FORM_LABELS.DEVICE_NAME,
    sample_type: DEVICE_FORM_LABELS.SAMPLE_TYPE,
    workstation: DEVICE_FORM_LABELS.WORKSTATION,
    device_protocol: DEVICE_FORM_LABELS.CONNECTION_TYPE,
    ip_address: DEVICE_FORM_LABELS.IP_ADDRESS,
    port: DEVICE_FORM_LABELS.PORT,
    baud_rate: DEVICE_FORM_LABELS.BAUD_RATE,
    parity: DEVICE_FORM_LABELS.PARITY,
    data_bits: DEVICE_FORM_LABELS.DATA_BITS,
    stop_bits: DEVICE_FORM_LABELS.STOP_BITS
};

export const GENERIC_REQUIRED_LABEL = 'Thông tin bắt buộc';

export const DEVICE_STATUS_LABELS = [
    { value: DeviceStatus.ACTIVE, label: "Đã kích hoạt" },
    { value: DeviceStatus.INACTIVE, label: "Chưa kích hoạt" },
    { value: DeviceStatus.NOT_CHECKED, label: "Chưa kiểm tra" },
    { value: DeviceStatus.CHECKING, label: "Đang kiểm tra" },
];

export const DEVICE_FORM_PLACEHOLDERS = {
    CONNECTION_TYPE: 'Chọn loại kết nối',
    DATA_BITS: 'Nhập databits',
    DEVICE_CODE: 'Nhập mã thiết bị',
    DEVICE_NAME: 'Nhập tên thiết bị',
    IP_ADDRESS: 'Nhập địa chỉ IP',
    PARITY: 'Nhập parity',
    PORT: 'Nhập port',
    SAMPLE_TYPE: 'Chọn mẫu xét nghiệm',
    STOP_BITS: 'Nhập stopbits',
    SUPPLIER: 'Nhập hãng sản xuất',
    WORKSTATION: 'Chọn máy trạm',
    BAUD_RATE: 'Nhập baudrate'
};

export const VALIDATION_MESSAGES = {
    BAUD_RATE_MUST_BE_NUMBER: 'Baudrate phải là một số',
    BAUD_RATE_REQUIRED: 'Baudrate không được bỏ trống',
    DATA_BITS_MUST_BE_NUMBER: 'Databits phải là một số',
    DATA_BITS_REQUIRED: 'Databits không được bỏ trống',
    DEVICE_CODE_REQUIRED: 'Mã thiết bị không được bỏ trống',
    DEVICE_NAME_REQUIRED: 'Tên thiết bị không được bỏ trống',
    DEVICE_PROTOCOL_REQUIRED: 'Loại kết nối không được bỏ trống',
    IP_ADDRESS_REQUIRED: 'Địa chỉ IP không được bỏ trống',
    PARITY_MUST_BE_NUMBER: 'Parity phải là một số',
    PARITY_REQUIRED: 'Parity không được bỏ trống',
    PORT_MUST_BE_NUMBER: 'Port phải là một số',
    PORT_REQUIRED: 'Port không được bỏ trống',
    REQUIRED: 'Trường này không được bỏ trống',
    SAMPLE_TYPE_REQUIRED: 'Vui lòng chọn mẫu xét nghiệm',
    SAMPLE_TYPE_CODE_REQUIRED: 'Nhóm xét nghiệm không được bỏ trống',
    STOP_BITS_MUST_BE_NUMBER: 'Stopbits phải là một số',
    STOP_BITS_REQUIRED: 'Stopbits không được bỏ trống',
    WORKSTATION_REQUIRED: 'Vui lòng chọn mẫu máy trạm kết nối'
};

export const TOAST_MESSAGES = {
    SUCCESS: {
        DEVICE_CREATED: 'Tạo thiết bị thành công',
        DEVICE_CONNECTED: 'Kết nối thiết bị thành công',
        DEVICE_UPDATED: 'Cập nhật thiết bị thành công'
    },
    ERROR: {
        DEVICE_CONNECT_FAILED: 'Không thể kết nối thiết bị',
        DEVICE_ID_NOT_FOUND: 'Không tìm thấy ID thiết bị',
        DEVICE_INFO_NOT_FOUND: 'Không tìm thấy thông tin thiết bị',
        DEVICE_UPDATE_FAILED: 'Cập nhật thiết bị không thành công',
        FETCH_DEVICE_FAILED: 'Không thể lấy thông tin thiết bị',
        FETCH_SAMPLE_TYPES_FAILED: 'Không thể lấy danh sách mẫu xét nghiệm',
        FETCH_WORKSTATIONS_FAILED: 'Không thể lấy danh sách máy trạm'
    },
    WARNING: {
        DEVICE_CONNECT_WARNING: 'Không thể kết nối thiết bị'
    }
};

export const BUTTON_LABELS = {
    BACK: 'Quay lại',
    UPDATE: 'Cập nhật',
    CREATE: 'Tạo mới',
    SAVE: 'Lưu'
};

export const INITIAL_LAZY_PARAMS: LazyParams = {
    page: DEFAULT_INITIAL_LAZY_PARAMS.page,
    rows: DEFAULT_INITIAL_LAZY_PARAMS.rows,
    first: DEFAULT_INITIAL_LAZY_PARAMS.first,
    sortOrder: DEFAULT_INITIAL_LAZY_PARAMS.sortOrder,
    sortField: DEFAULT_INITIAL_LAZY_PARAMS.sortField,
    filters: {
        global: {
            value: null,
            matchMode: 'contains'
        }
    }
};