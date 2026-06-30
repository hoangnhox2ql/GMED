import { BreadcrumbItem, DEFAULT_INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/base';
import { KeyStatus } from '@/modules/device-management/enums/key.enum';

export const PAGE_NAME = 'Quản lý khóa kết nối';

export const BREADCRUMB_HOME: BreadcrumbItem = { icon: 'pi pi-home', url: '/' };

export const BREADCRUMB_ITEMS = [
    { label: 'Quản lý máy trạm & thiết bị', url: '#' },
    { label: PAGE_NAME, to: '/device_managements/key_management' }
];

export const INITIAL_LAZY_PARAMS = {
    first: DEFAULT_INITIAL_LAZY_PARAMS.first,
    rows: DEFAULT_INITIAL_LAZY_PARAMS.rows,
    page: DEFAULT_INITIAL_LAZY_PARAMS.page,
    sortField: undefined,
    sortOrder: undefined
};

export const STATUS_OPTIONS = [
    { label: 'Chưa sử dụng', value: KeyStatus.UNUSED },
    { label: 'Đã sử dụng', value: KeyStatus.USED },
    { label: 'Hết hạn', value: KeyStatus.EXPIRED }
];
