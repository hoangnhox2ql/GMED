import { BreadcrumbItem, DEFAULT_INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/base';

export const PAGE_NAME: string = 'Quản lý danh mục dịch vụ';
export const BREADCRUMB_HOME: BreadcrumbItem = { icon: 'pi pi-home', url: '/' };
export const BREADCRUMB_ITEMS: BreadcrumbItem[] = [{ label: PAGE_NAME }];

export const STATUS_OPTIONS = [
    { label: 'Hoạt động', value: 'true' },
    { label: 'Không hoạt động', value: 'false' }
];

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