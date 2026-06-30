import { useState, useRef, useEffect } from 'react';
import { Toast } from 'primereact/toast';
import { api } from '@/modules/admin/api/api';
import { SampleType } from '@/modules/master-data/types/sample-types';
import { ApiResponse, LazyParams } from '@/modules/master-data/types/base-types';
import { API_ENDPOINTS } from '@/modules/master-data/constants/api_endpoint';
import { INITIAL_LAZY_PARAMS } from '@/modules/master-data/constants/sample-types';
import { DataTablePageEvent } from 'primereact/datatable';

export const useSampleTypes = () => {
    const [sampleTypes, setSampleTypes] = useState<SampleType[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [totalRecords, setTotalRecords] = useState<number>(0);
    const [lazyParams, setLazyParams] = useState<LazyParams>(INITIAL_LAZY_PARAMS);
    const [searchValue, setSearchValue] = useState<string>('');
    const toast = useRef<Toast>(null);

    const loadSampleTypes = async (): Promise<void> => {
        try {
            setLoading(true);

            const params: any = {
                page: Math.max(1, lazyParams.page),
                limit: lazyParams.rows,
                sort: lazyParams.sortField ? `${lazyParams.sortOrder === 1 ? '' : '-'}${lazyParams.sortField}` : undefined,
            };

            if (searchValue) {
                params.search = searchValue;
            }
            const response = await api.get<ApiResponse<SampleType>>(`${API_ENDPOINTS.SAMPLE_TYPES}`, {
                headers: {
                    'Content-Type': 'application/json'
                },
                params
            });

            setSampleTypes(response.data.data);
            setTotalRecords(response.data.total);
            setLoading(false);
        } catch (error: any) {
            console.error('Lỗi khi tải dữ liệu:', error);
            setLoading(false);
            toast.current?.show({
                severity: 'error',
                summary: 'Lỗi',
                detail: error.response?.data?.message || 'Đã xảy ra lỗi khi tải dữ liệu',
                life: 3000
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSampleTypes();
    }, [lazyParams]);

    const onPage = (event: DataTablePageEvent): void => {
        const newPage = Math.max(1, Math.floor(event.first / event.rows) + 1);
        const newLazyParams = {
            ...lazyParams,
            first: event.first,
            rows: event.rows,
            page: newPage
        };
        setLazyParams(newLazyParams);
    };

    const onSort = (event: any): void => {
        setLazyParams({
            ...lazyParams,
            sortField: event.sortField,
            sortOrder: event.sortOrder ?? undefined
        });
    };

    return {
        sampleTypes,
        loading,
        totalRecords,
        lazyParams,
        setLazyParams,
        searchValue,
        setSearchValue,
        toast,
        onPage,
        onSort,
        loadSampleTypes
    };
}; 