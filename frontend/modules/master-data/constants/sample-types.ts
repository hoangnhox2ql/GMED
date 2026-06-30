import { BreadcrumbItem, DEFAULT_INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/base';

export const PAGE_NAME = 'Quản lý danh mục mẫu';
export const BREADCRUMB_HOME: BreadcrumbItem = { icon: 'pi pi-home', url: '/' };
export const BREADCRUMB_ITEMS: BreadcrumbItem[] = [{ label: 'Quản lý danh mục' }, { label: 'Quản lý danh mục mẫu' }];

export const PAGE_SIZE_OPTIONS = [
    { label: '5', value: 5 },
    { label: '10', value: 10 },
    { label: '20', value: 20 },
    { label: '50', value: 50 },
    { label: '100', value: 100 }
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
