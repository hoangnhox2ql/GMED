import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { api } from '@/modules/admin/api/api';
import { TestIndex, LazyParams } from '@/modules/master-data/types/test-indicators';
import { ApiResponse } from '@/modules/master-data/types/base-types';
import { API_ENDPOINTS } from '@/modules/master-data/constants/api_endpoint';
import { DEFAULT_INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/base';
import { DataTablePageEvent } from 'primereact/datatable';

/**
 * Test-indicator list hook — TanStack Query (replaces the previous
 * useEffect+useState fetch). Return shape is unchanged so consumers
 * (TestIndexTable) need no edits: `loadTestIndices()` now refetches the query,
 * so the existing post-create / post-delete refresh still works.
 */
export const useTestIndices = () => {
    const [lazyParams, setLazyParams] = useState<LazyParams>({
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
    });
    const [searchValue, setSearchValue] = useState<string>('');
    const [selectedValueType, setSelectedValueType] = useState<number | null>(null);

    // Search/value-type stay apply-on-demand (matches prior behaviour): the query
    // key tracks lazyParams; the queryFn reads the current searchValue/
    // selectedValueType; loadTestIndices() (= refetch) re-runs with whatever
    // search value is current.
    const { data, isLoading, isFetching, refetch, error } = useQuery({
        queryKey: queryKeys.testIndices.list(lazyParams),
        queryFn: async () => {
            const params: any = {
                page: Math.max(1, lazyParams.page),
                limit: lazyParams.rows,
                sort: lazyParams.sortField ? `${lazyParams.sortOrder === 1 ? '' : '-'}${lazyParams.sortField}` : undefined
            };

            if (searchValue) {
                params.search = searchValue;
            }

            if (selectedValueType) {
                params.value_type = selectedValueType;
            }

            const response = await api.get<ApiResponse<TestIndex>>(`${API_ENDPOINTS.TEST_INDICATORS}`, {
                headers: {
                    'Content-Type': 'application/json'
                },
                params: params
            });

            return response.data;
        },
        placeholderData: (prev) => prev
    });

    const testIndices = data?.data ?? [];
    const totalRecords = data?.total ?? 0;
    const loading = isLoading || isFetching;

    // Preserve the prior toast-on-error UX (React Query v5 has no onError option).
    useEffect(() => {
        if (error) {
            console.error('Lỗi khi tải dữ liệu:', error);
            // API-error toast removed: the axios interceptor auto-shows the backend message.
        }
    }, [error]);

    const loadTestIndices = async (): Promise<void> => {
        await refetch();
    };

    const handleSearch = () => {
        setLazyParams({
            ...lazyParams,
            first: DEFAULT_INITIAL_LAZY_PARAMS.first,
            page: DEFAULT_INITIAL_LAZY_PARAMS.page
        });
        loadTestIndices();
    };

    const handleReset = () => {
        setSearchValue('');
        setSelectedValueType(null);
        setLazyParams({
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
        });
        setTimeout(() => {
            loadTestIndices();
        }, 0);
    };

    const onPage = (event: DataTablePageEvent): void => {
        const newPage = Math.max(1, Math.floor(event.first / event.rows) + 1);
        setLazyParams(prev => ({
            ...prev,
            first: event.first,
            rows: event.rows,
            page: newPage
        }));
    };

    const onSort = (event: any): void => {
        setLazyParams({
            ...lazyParams,
            sortField: event.sortField,
            sortOrder: event.sortOrder ?? undefined
        });
    };

    const onFilter = (e: React.ChangeEvent<HTMLInputElement>): void => {
        const value = e.target.value;
        setLazyParams({
            ...lazyParams,
            first: DEFAULT_INITIAL_LAZY_PARAMS.first,
            page: DEFAULT_INITIAL_LAZY_PARAMS.page,
            filters: {
                ...lazyParams.filters,
                global: {
                    value: value.length > 0 ? value : null,
                    matchMode: 'contains'
                }
            }
        });
    };

    const onPageSizeChange = (e: { value: number }): void => {
        setLazyParams({
            ...lazyParams,
            first: DEFAULT_INITIAL_LAZY_PARAMS.first,
            page: DEFAULT_INITIAL_LAZY_PARAMS.page,
            rows: e.value
        });
    };

    return {
        testIndices,
        loading,
        totalRecords,
        lazyParams,
        setLazyParams,
        searchValue,
        setSearchValue,
        selectedValueType,
        setSelectedValueType,
        handleSearch,
        handleReset,
        onPage,
        onSort,
        onFilter,
        onPageSizeChange,
        loadTestIndices
    };
};
