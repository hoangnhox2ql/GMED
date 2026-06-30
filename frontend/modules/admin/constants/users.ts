import { DEFAULT_INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/base';

export const STATUS_OPTIONS = [
    { label: 'Hoạt động', value: true },
    { label: 'Không hoạt động', value: false }
];

export const SORT_OPTIONS = [
    { label: 'Mã người dùng', value: 'detail_user.user_code' },
    { label: 'Họ và tên', value: 'detail_user.name' },
    { label: 'Tên đăng nhập', value: 'username' },
    { label: 'Trạng thái', value: 'status' }
];

export const BREADCRUMB_HOME = { icon: 'pi pi-home', url: '/' };
export const BREADCRUMB_ITEMS = [{ label: 'Quản lý người dùng' }];
export const PAGE_NAME = 'Quản lý tài khoản';

export const INITIAL_LAZY_PARAMS = {
    first: DEFAULT_INITIAL_LAZY_PARAMS.first,
    rows: DEFAULT_INITIAL_LAZY_PARAMS.rows,
    page: DEFAULT_INITIAL_LAZY_PARAMS.page,
    sortField: undefined,
    sortOrder: undefined,
    filters: {
        global: {
            value: null,
            matchMode: 'contains'
        }
    }
}; 