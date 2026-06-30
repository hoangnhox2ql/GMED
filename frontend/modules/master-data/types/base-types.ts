export interface StatusOption {
  label: string;
  value: string;
}

export interface PageSizeOption {
  label: string;
  value: number;
}

export interface ApiResponse<T> {
  page: number;
  limit: number;
  total: number;
  pages: number;
  data: T[];
  success?: boolean;
}
export interface LazyParams {
    first: number;
    rows: number;
    page: number;
    sortField?: string;
    sortOrder?: 1 | 0 | -1 | undefined;
    filters?: {
        global?: {
            value: string | null;
            matchMode: string;
        };
        [key: string]: any;
    };
}