import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { api } from '@/modules/admin/api/api';
import { showSuccess } from '@/modules/admin/api/globalToast';
import { TestCatalogue, LazyParams } from '@/modules/master-data/types/test-catalogue';
import { ApiResponse } from '@/modules/master-data/types/base-types';
import { API_ENDPOINTS } from '@/modules/master-data/constants/api_endpoint';
import { INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/test-catalogue';
import { DataTablePageEvent } from 'primereact/datatable';


/**
 * Test-catalogue list hook — TanStack Query migration (replaces the previous
 * useEffect+useState fetch). Return shape is unchanged so consumers
 * (useTestCatalogueManager) need no edits: `loadTestCatalogues()` now refetches
 * the query, so the existing post-create / post-update / post-delete refresh
 * still works.
 */
export const useTestCatalogue = () => {
    const [lazyParams, setLazyParams] = useState<LazyParams>(INITIAL_LAZY_PARAMS);
    const [searchValue, setSearchValue] = useState<string>('');
    const [selectedStatus, setSelectedStatus] = useState<any>(null);

    // Search/status stay apply-on-demand (matches prior behaviour: the old
    // useEffect tracked only [lazyParams]). The query key tracks lazyParams; the
    // queryFn reads the current searchValue/selectedStatus; loadTestCatalogues()
    // (= refetch) re-runs with whatever search/status value is current.
    const { data, isLoading, isFetching, refetch, error } = useQuery({
        queryKey: queryKeys.testCatalogues.list(lazyParams),
        queryFn: async () => {
            const params: any = {
                page: Math.max(1, lazyParams.page),
                limit: lazyParams.rows,
                sort: lazyParams.sortField ? `${lazyParams.sortOrder === 1 ? '' : '-'}${lazyParams.sortField}` : undefined,
            };

            if (searchValue) {
                params.search = searchValue;
            }

            if (selectedStatus !== null) {
                params.status = selectedStatus === 'true';
            }

            const response = await api.get<ApiResponse<TestCatalogue>>(API_ENDPOINTS.TEST_CATALOGUES, {
                headers: {
                    'Content-Type': 'application/json'
                },
                params
            });
            return response.data;
        },
        placeholderData: (prev) => prev
    });

    const testCatalogues = data?.data ?? [];
    const totalRecords = data?.total ?? 0;
    const loading = isLoading || isFetching;

    // Preserve the prior toast-on-error UX (React Query v5 has no onError option).
    useEffect(() => {
        if (error) {
            console.error('Lỗi khi tải dữ liệu:', error);
        }
    }, [error]);

    const loadTestCatalogues = () => refetch();

    const deleteItem = async (id: string) => {
        try {
            await api.delete(`${API_ENDPOINTS.TEST_CATALOGUES}/${id}`, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            showSuccess('Đã xóa danh mục thành công', 'Thành công');
            loadTestCatalogues();
            return true;
        } catch (error: any) {
            console.error('Lỗi khi xóa danh mục:', error);
            throw error;
        }
    };

    const updateItem = async (id: string, data: any) => {
        try {
            await api.put(
                `${API_ENDPOINTS.TEST_CATALOGUES}/${id}`,
                data,
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            showSuccess('Đã cập nhật danh mục thành công', 'Thành công');
            loadTestCatalogues();
            return true;
        } catch (error: any) {
            console.error('Lỗi khi cập nhật danh mục:', error);
            throw error;
        }
    };

    const createItem = async (data: any) => {
        try {
            await api.post(
                API_ENDPOINTS.TEST_CATALOGUES,
                data,
                {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
            );
            showSuccess('Đã thêm danh mục mới thành công', 'Thành công');
            loadTestCatalogues();
            return true;
        } catch (error: any) {
            console.error('Lỗi khi tạo danh mục:', error);
            throw error;
        }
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

    return {
        testCatalogues,
        loading,
        totalRecords,
        lazyParams,
        setLazyParams,
        searchValue,
        setSearchValue,
        selectedStatus,
        setSelectedStatus,
        onPage,
        onSort,
        deleteItem,
        updateItem,
        createItem,
        loadTestCatalogues
    };
};
