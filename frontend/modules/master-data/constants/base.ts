import { LazyParams } from '@/modules/master-data/types/base-types';

export interface BreadcrumbItem {
  icon?: string;
  url?: string;
  to?: string;
  label?: string;
}

export const DEFAULT_INITIAL_LAZY_PARAMS: LazyParams = {
  page: 1,
  first: 0,
  rows: 10,
  sortOrder: -1,
  sortField: undefined,
};
