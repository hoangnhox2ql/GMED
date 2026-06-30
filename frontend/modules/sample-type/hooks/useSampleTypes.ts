import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { LazyParams } from '@/modules/sample-type/types';
import { INITIAL_LAZY_PARAMS } from '@/modules/sample-type/constants';
import { sampleTypeService } from '@/modules/sample-type/services';
import { DataTablePageEvent } from 'primereact/datatable';

/**
 * Sample-type list hook — TanStack Query pilot (replaces the previous
 * useEffect+useState fetch). Return shape is unchanged so consumers
 * (SampleTypeTable) need no edits: `loadSampleTypes()` now refetches the query,
 * so the existing post-create / post-delete refresh still works.
 */
export const useSampleTypes = () => {
    const [lazyParams, setLazyParams] = useState<LazyParams>(INITIAL_LAZY_PARAMS);
    const [searchValue, setSearchValue] = useState<string>('');

    // Search stays apply-on-demand (matches prior behaviour): the query key tracks
    // lazyParams; the queryFn reads the current searchValue; loadSampleTypes()
    // (= refetch) re-runs with whatever search value is current.
    const { data, isLoading, isFetching, refetch } = useQuery({
        queryKey: queryKeys.sampleTypes.list(lazyParams),
        queryFn: () =>
            sampleTypeService.getSampleTypes({
                page: Math.max(1, lazyParams.page),
                limit: lazyParams.rows,
                sort: lazyParams.sortField
                    ? `${lazyParams.sortOrder === 1 ? '' : '-'}${lazyParams.sortField}`
                    : undefined,
                search: searchValue || undefined
            }),
        placeholderData: (prev) => prev
    });

    // The axios interceptor auto-shows API errors, so no local error toast here.

    const onPage = (event: DataTablePageEvent): void => {
        const newPage = Math.max(1, Math.floor(event.first / event.rows) + 1);
        setLazyParams((prev) => ({ ...prev, first: event.first, rows: event.rows, page: newPage }));
    };

    const onSort = (event: any): void => {
        setLazyParams((prev) => ({
            ...prev,
            sortField: event.sortField,
            sortOrder: event.sortOrder ?? undefined
        }));
    };

    return {
        sampleTypes: data?.data ?? [],
        loading: isLoading || isFetching,
        totalRecords: data?.total ?? 0,
        lazyParams,
        setLazyParams,
        searchValue,
        setSearchValue,
        onPage,
        onSort,
        loadSampleTypes: () => refetch()
    };
};
