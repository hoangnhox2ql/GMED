import { BreadcrumbItem, DEFAULT_INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/base';
import { LazyParams } from '@/modules/master-data/types/base-types';
import { WorkstationStatus } from "@/modules/device-management/enums/workstation.enum";

export const PAGE_NAME = "Quản lý máy trạm ";

export const BREADCRUMB_HOME: BreadcrumbItem = { icon: 'pi pi-home', url: '/' };
export const BREADCRUMB_ITEMS = [
    { label: "Quản lý máy trạm & thiết bị" },
    { label: PAGE_NAME },
];

export const STATUS_OPTIONS = [
    { label: 'Hoạt động', value: WorkstationStatus.ACTIVE.toString() },
    { label: 'Không hoạt động', value: WorkstationStatus.INACTIVE.toString() },
    { label: 'Đang chờ', value: WorkstationStatus.PENDING.toString() }
];

export const INITIAL_LAZY_PARAMS: LazyParams = {
    first: DEFAULT_INITIAL_LAZY_PARAMS.first,
    rows: DEFAULT_INITIAL_LAZY_PARAMS.rows,
    page: DEFAULT_INITIAL_LAZY_PARAMS.page,
    sortField: undefined,
    sortOrder: DEFAULT_INITIAL_LAZY_PARAMS.sortOrder as 1 | 0 | -1 | undefined,
    filters: {
        global: {
            value: null,
            matchMode: 'contains'
        }
    }
};
