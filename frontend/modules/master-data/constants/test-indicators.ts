import { PageSizeOption } from '@/modules/master-data/types/base-types';
import { BreadcrumbItem } from '@/modules/master-data/constants/base';
import { DEFAULT_INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/base';
import { TestIndexValueType } from '@/enums/test-index.enum';

export const PAGE_NAME: string = 'Quản lý chỉ số xét nghiệm';
export const BREADCRUMB_HOME: BreadcrumbItem = { icon: 'pi pi-home', url: '/' };
export const BREADCRUMB_ITEMS: BreadcrumbItem[] = [{ label: 'Quản lý danh mục' }, { label: 'Quản lý chỉ số xét nghiệm' }];

export const STATUS_OPTIONS = [
    { label: 'Loại kết quả', value: null },
    { label: 'Định lượng', value: TestIndexValueType.QUANTITATIVE },
    { label: 'Định tính', value: TestIndexValueType.QUALITATIVE }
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

export const PAGE_SIZE_OPTIONS: PageSizeOption[] = [
    { label: '5', value: 5 },
    { label: '10', value: 10 },
    { label: '20', value: 20 },
    { label: '50', value: 50 },
    { label: '100', value: 100 }
];
