import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/config/queryKeys';
import { useSampleTypeOptions } from '@/modules/sample-type/hooks/useSampleTypeOptions';

import { DeviceStatus } from '@/modules/device-management/enums/device.enum';
import { DEVICE_STATUS_LABELS, INITIAL_LAZY_PARAMS } from '@/modules/device-management/constants/device.constant';
import { ListDevice, DeleteDevice, ConnectDevice, DisconnectDevice, ActivateDevice } from '@/modules/device-management/services/DeviceService';
import { DeviceData } from '@/modules/device-management/types/device.types';

import { LazyParams } from '@/modules/master-data/types/base-types';

import { normalizeDeviceData } from '@/modules/device-management/utils/device.utils';
import { showSuccess } from '@/modules/admin/api/globalToast';

/**
 * Device management list hook — TanStack Query (replaces the previous
 * useEffect+useState+axios fetch). The return shape is unchanged so consumers
 * (DeviceManagement, DeviceListTable) need no edits.
 *
 * Search/sample-type/status/supplier filters stay apply-on-demand: the query
 * key tracks lazyParams + the *applied* filter state, and only handleSearch /
 * handleResetFilters change that applied state — raw keystrokes (searchValue,
 * selectedSampleType, ...) are NOT in the key, so typing does not refetch.
 * Mutations invalidate `queryKeys.devices.all` to refresh the list.
 */
export const useDeviceManagement = () => {
    const queryClient = useQueryClient();

    const [lazyParams, setLazyParams] = useState<LazyParams>(INITIAL_LAZY_PARAMS);
    // UI filter states (typing/selecting should NOT trigger search automatically)
    const [searchValue, setSearchValue] = useState('');
    const [selectedStatus, setSelectedStatus] = useState<DeviceStatus | DeviceStatus.ACTIVE>(DeviceStatus.ACTIVE);
    const [selectedSampleType, setSelectedSampleType] = useState<string | null>(null);
    const [supplierFilter, setSupplierFilter] = useState('');

    // Applied filters (only change when user clicks the Search/Reset button)
    const [appliedSearchValue, setAppliedSearchValue] = useState('');
    const [appliedSelectedStatus, setAppliedSelectedStatus] = useState<DeviceStatus | null>(DeviceStatus.ACTIVE);
    const [appliedSelectedSampleType, setAppliedSelectedSampleType] = useState<string | null>(null);
    const [appliedSupplierFilter, setAppliedSupplierFilter] = useState('');

    const statusOptions = DEVICE_STATUS_LABELS;

    // Sample-type dropdown options — shared reference-options hook (also fixes
    // the old limit=1000 → 400 bug). Raw response is { data: SampleType[], ... }.
    const stQuery = useSampleTypeOptions();
    const sampleTypeOptions = useMemo<{ label: string; value: string }[]>(
        () => (stQuery.data?.data ?? []).map((st: any) => ({ label: st.type_name, value: st._id })),
        [stQuery.data]
    );

    const updateUrlFromState = (overrides?: {
        page?: number;
        rows?: number;
        search?: string;
        sample_type?: string | null;
        status?: DeviceStatus | null;
    }) => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams();
        const searchParam = overrides?.search ?? searchValue;
        const sampleParam = overrides?.sample_type ?? selectedSampleType;
        const statusParam = overrides?.status ?? selectedStatus;
        const pageParam = overrides?.page ?? lazyParams.page;
        const rowsParam = overrides?.rows ?? lazyParams.rows;

        if (statusParam !== undefined && statusParam !== null) params.set('status', String(statusParam));
        if (pageParam) params.set('page', String(pageParam));
        if (rowsParam) params.set('rows', String(rowsParam));
        if (sampleParam) params.set('sample_type', String(sampleParam));
        if (searchParam) params.set('search', searchParam);

        const newUrl = params.toString() ? `${window.location.pathname}?${params.toString()}` : window.location.pathname;
        window.history.replaceState({}, '', newUrl);
    };

    // Device list query — key tracks pagination + the applied filters; the
    // queryFn reads the current applied state. Changing lazyParams (paging) or
    // the applied* state (via handleSearch/handleResetFilters) re-runs the fetch.
    const { data, isLoading, isFetching, refetch } = useQuery({
        queryKey: queryKeys.devices.list({
            page: lazyParams.page,
            rows: lazyParams.rows,
            search: appliedSearchValue,
            sample_type: appliedSelectedSampleType,
            status: appliedSelectedStatus,
            supplier: appliedSupplierFilter
        }),
        queryFn: async () => {
            const queryParams: any = {};
            if (appliedSearchValue) queryParams.search = appliedSearchValue;
            if (appliedSelectedSampleType) queryParams.sample_type = appliedSelectedSampleType;
            if (appliedSelectedStatus) queryParams.status = appliedSelectedStatus;
            if (appliedSupplierFilter) queryParams.supplier = appliedSupplierFilter;

            const result = await ListDevice({
                page: lazyParams.page,
                limit: lazyParams.rows,
                ...queryParams
            });

            if (result.success && result.data) {
                return {
                    data: result.data.map(normalizeDeviceData),
                    total: result.total || 0
                };
            }
            return { data: [] as DeviceData[], total: 0 };
        },
        placeholderData: (prev) => prev
    });

    const devices = data?.data ?? [];
    const totalRecords = data?.total ?? 0;
    const loading = isLoading || isFetching;

    // The axios interceptor auto-shows the backend error message for list-load
    // failures, so no local error toast is needed here.

    const loadDevices = async (): Promise<void> => {
        await refetch();
    };

    const handleSearch = async () => {
        // Apply filters only when clicking Search
        setAppliedSearchValue(searchValue);
        setAppliedSelectedSampleType(selectedSampleType);
        setAppliedSelectedStatus(selectedStatus);
        setAppliedSupplierFilter(supplierFilter);

        // reset to first page when searching
        setLazyParams((prev) => ({
            ...prev,
            page: INITIAL_LAZY_PARAMS.page,
            first: INITIAL_LAZY_PARAMS.first
        }));
        updateUrlFromState({ page: INITIAL_LAZY_PARAMS.page, rows: lazyParams.rows, search: searchValue, sample_type: selectedSampleType, status: selectedStatus });
    };

    const handleResetFilters = async () => {
        // Reset UI filter state
        setSearchValue('');
        setSelectedStatus(DeviceStatus.ACTIVE);
        setSelectedSampleType(null);
        setSupplierFilter('');

        // Reset applied filters
        setAppliedSearchValue('');
        setAppliedSelectedStatus(DeviceStatus.ACTIVE);
        setAppliedSelectedSampleType(null);
        setAppliedSupplierFilter('');

        setLazyParams((prev) => ({
            ...prev,
            page: INITIAL_LAZY_PARAMS.page,
            first: INITIAL_LAZY_PARAMS.first
        }));

        // Ensure URL reflects cleared filters
        updateUrlFromState({ page: INITIAL_LAZY_PARAMS.page, rows: lazyParams.rows, search: '', sample_type: null, status: DeviceStatus.ACTIVE });
    };

    // Device actions
    const disconnectDeviceItem = async (_id: string): Promise<boolean> => {
        if (!_id) return false;
        try {
            const result = await DisconnectDevice(_id);
            if (result.success && result.data) {
                showSuccess(result.message || 'Ngắt kết nối thiết bị thành công', 'Thành công', { life: 3000 });
                queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
                return true;
            } else {
                // API error message is auto-shown by the axios interceptor.
                return false;
            }
        } catch (error: any) {
            // API error message is auto-shown by the axios interceptor.
            return false;
        }
    };

    const connectDeviceItem = async (_id: string): Promise<boolean> => {
        if (!_id) return false;
        try {
            const result = await ConnectDevice(_id);
            if (result.success && result.data) {
                showSuccess(result.message || 'Kết nối thiết bị thành công', 'Thành công', { life: 3000 });
                queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
                return true;
            } else {
                // API error message is auto-shown by the axios interceptor.
                return false;
            }
        } catch (error: any) {
            // API error message is auto-shown by the axios interceptor.
            return false;
        }
    };

    const activateDeviceItem = async (_id: string): Promise<boolean> => {
        if (!_id) return false;
        try {
            const result = await ActivateDevice(_id);
            if (result.success && result.data) {
                showSuccess(result.message || 'Kích hoạt thiết bị thành công', 'Thành công', { life: 3000 });
                queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
                return true;
            } else {
                // API error message is auto-shown by the axios interceptor.
                return false;
            }
        } catch (error: any) {
            // API error message is auto-shown by the axios interceptor.
            return false;
        }
    };

    const deleteDeviceItem = async (_id: string): Promise<boolean> => {
        if (!_id) return false;
        try {
            const result = await DeleteDevice(_id);
            if (result.success) {
                showSuccess(result.message || 'Xóa thiết bị thành công', 'Thành công', { life: 3000 });
                queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
                return true;
            } else {
                // API error message is auto-shown by the axios interceptor.
                return false;
            }
        } catch (error: any) {
            // API error message is auto-shown by the axios interceptor.
            return false;
        }
    };

    return {
        devices,
        totalRecords,
        loading,
        lazyParams,
        setLazyParams,
        searchValue,
        setSearchValue,
        selectedStatus,
        setSelectedStatus,
        selectedSampleType,
        setSelectedSampleType,
        supplierFilter,
        setSupplierFilter,
        sampleTypeOptions,
        statusOptions,
        handleSearch,
        handleResetFilters,
        disconnectDeviceItem,
        connectDeviceItem,
        activateDeviceItem,
        deleteDeviceItem
    };
};
