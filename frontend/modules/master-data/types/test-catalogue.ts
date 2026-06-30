export interface CreatedBy {
    _id: string;
    username: string;
}

export interface TestCatalogue {
    _id: string;
    test_catalogue_name: string;
    description: string;
    status: boolean;
    created_by: CreatedBy;
    test_lists: string[];
    created_at: string;
    updated_at: string;
    test_catalogue_code: string;
    __v: number;
}

export interface PaginationParams {
    page: number;
    limit: number;
    search?: string;
    status?: boolean;
}

export interface FormData {
    test_catalogue_code: string;
    test_catalogue_name: string;
    description: string;
    status?: boolean;
}

export interface LazyParams {
    first: number;
    rows: number;
    page: number;
    sortField?: string;
    sortOrder?: number;
    filters?: {
        global?: {
            value: string | null;
            matchMode: string;
        };
        [key: string]: any;
    };
}