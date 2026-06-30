import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { GetDeviceById } from '@/modules/device-management/services/DeviceService';
import { useTestIndexOptions } from '@/modules/master-data/hooks/useTestIndexOptions';
import {
    GetDeviceTestIndices,
    DeleteTestIndexById,
    UpdateDeviceTestIndex,
    AddDeviceTestIndex
} from '@/app/api/TestIndexApi';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';

export interface TestIndex {
    _id: string;
    test_index_code: string;
    index_name: string;
    unit: string;
    is_active: boolean;
    updated_at?: string;
}

export type TestIndexFormatted = {
    code: string;
    name: string;
    unit: string;
    _id: string;
};

/** Helper: chuẩn hoá mảng device_test_indexes từ response thành dạng bảng */
const formatDeviceTestIndices = (deviceTestIndexes: any[]): any[] =>
    (deviceTestIndexes || [])
        .filter((index: any) => index && index.test_index)
        .map((index: any) => ({
            id: index.test_index?._id || '',
            code: index.test_index?.test_index_code || '',
            name: index.test_index?.index_name || '',
            machineCode: index.device_test_index || '',
            unit: index.device_unit || index.test_index?.unit || '',
            conversionValue: index.convert_to || 1,
            status: index.status ? 'Active' : 'Inactive',
            statusBool: !!index.status,
            updatedAt: index.test_index?.updated_at
                ? new Date(index.test_index.updated_at).toLocaleString('vi-VN')
                : ''
        }));

export const useDeviceIndexConfig = (deviceId: string | null, showDeleteConfirmation: any) => {
    const queryClient = useQueryClient();
    const [deviceData, setDeviceData] = useState<any>(null);
    const [deviceLoading, setDeviceLoading] = useState<boolean>(true);
    const [displayDialog, setDisplayDialog] = useState<boolean>(false);

    // Lazy params bao gồm cả search
    const [lazyParams, setLazyParams] = useState({ page: 1, rows: 10, search: '' });

    // Debounce ref
    const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [newTestIndex, setNewTestIndex] = useState<any>({
        device_code: '',
        device_test_index: '',
        device_unit: '',
        convert_to: 1.0,
        test_index_code: '',
        test_index: '',
        status: true
    });
    const [editDialog, setEditDialog] = useState<boolean>(false);
    const [editingTestIndex, setEditingTestIndex] = useState<any>(null);
    const [validationTriggered, setValidationTriggered] = useState(false);
    const [validationErrors, setValidationErrors] = useState<any>({});

    const validate = (data: any) => {
        let errors: any = {};
        if (!data.test_index_code) errors.test_index_code = 'Vui lòng chọn chỉ số xét nghiệm.';
        if (!data.device_test_index) errors.device_test_index = 'Vui lòng nhập mã chỉ số trên thiết bị.';
        if (!data.device_unit) errors.device_unit = 'Vui lòng nhập đơn vị trên thiết bị.';
        if (!data.convert_to || data.convert_to <= 0) errors.convert_to = 'Hệ số chuyển đổi phải lớn hơn 0.';
        return errors;
    };

    // ─── Fetch thông tin thiết bị (chỉ 1 lần khi mount) ───────────────────────
    useEffect(() => {
        const fetchDeviceData = async () => {
            if (!deviceId) {
                showError('Không tìm thấy ID thiết bị', 'Lỗi', { life: 3000 });
                setDeviceLoading(false);
                return;
            }
            try {
                const response = await GetDeviceById(deviceId);
                if (response?.data) {
                    setDeviceData(response.data);
                }
            } catch {
                // API error toast handled globally by the axios interceptor
            } finally {
                setDeviceLoading(false);
            }
        };
        fetchDeviceData();
    }, [deviceId]);

    // ─── Fetch danh sách chỉ số (có search + phân trang server-side) ──────────
    // TanStack Query: queryFn đọc lazyParams hiện tại; đổi lazyParams (qua paging
    // hoặc search debounce) sẽ tự refetch. Invalidate khi mutate (xem các handler).
    const {
        data: deviceTestIndicesData,
        isLoading: listIsLoading,
        isFetching: listIsFetching,
        error: listError
    } = useQuery({
        queryKey: queryKeys.devices.testIndices(deviceId ?? '', lazyParams),
        queryFn: async () => {
            const result = await GetDeviceTestIndices(deviceId as string, {
                page: lazyParams.page,
                limit: lazyParams.rows,
                search: lazyParams.search || undefined
            });

            if (result?.success && Array.isArray(result.data)) {
                return {
                    items: formatDeviceTestIndices(result.data),
                    total: result.total ?? result.data.length
                };
            } else if (result?.data) {
                // Fallback: nếu API trả về object {data: device} có device_test_indexes
                const indices = result.data?.device_test_indexes;
                if (Array.isArray(indices)) {
                    return {
                        items: formatDeviceTestIndices(indices),
                        total: indices.length
                    };
                }
            }
            return { items: [], total: 0 };
        },
        placeholderData: (prev) => prev,
        enabled: !!deviceId
    });

    const deviceTestIndices = deviceTestIndicesData?.items ?? [];
    const totalRecords = deviceTestIndicesData?.total ?? 0;
    const loading = deviceLoading || listIsLoading || listIsFetching;

    // Toast-on-error cho list query (React Query v5 không có onError option).
    useEffect(() => {
        if (listError) {
            // API error toast handled globally by the axios interceptor
        }
    }, [listError]);

    // ─── Hàm xử lý search với debounce ───────────────────────────────────────
    const handleSearch = useCallback((value: string) => {
        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = setTimeout(() => {
            setLazyParams(prev => ({ ...prev, page: 1, search: value }));
        }, 400);
    }, []);

    // ─── Danh sách chỉ số có sẵn để chọn khi thêm mới (shared options hook) ───
    const tiQuery = useTestIndexOptions();
    const availableTestIndices: TestIndexFormatted[] = (tiQuery.data?.data ?? []).map((index: TestIndex) => ({
        _id: index._id,
        code: index.test_index_code,
        name: index.index_name,
        unit: index.unit || '',
        is_active: index.is_active
    }));
    const loadingTestIndices = tiQuery.isLoading || tiQuery.isFetching;

    // ─── Handlers ─────────────────────────────────────────────────────────────
    const handleEdit = (rowData: any) => {
        setEditingTestIndex({
            id: rowData.id,
            device_test_index: rowData.machineCode,
            device_unit: rowData.unit,
            convert_to: rowData.conversionValue,
            status: rowData.statusBool
        });
        setEditDialog(true);
        setValidationTriggered(false);
    };

    const handleDelete = (rowData: any) => {
        if (!rowData) return;
        showDeleteConfirmation(
            `chỉ số xét nghiệm ${rowData.name} (${rowData.code})`,
            () => deleteTestIndexItem(rowData.id, rowData.name, rowData.code)
        );
    };

    const handleDialogClose = () => {
        setValidationTriggered(false);
        setDisplayDialog(false);
        setNewTestIndex({
            device_code: '',
            device_test_index: '',
            device_unit: '',
            convert_to: 1.0,
            test_index_code: '',
            test_index: '',
            status: true
        });
    };

    const deleteTestIndexItem = async (indexId: string, indexName: string, indexCode: string): Promise<boolean> => {
        try {
            if (!indexId) {
                showError('Không tìm thấy ID chỉ số xét nghiệm', 'Lỗi', { life: 3000 });
                return false;
            }
            await DeleteTestIndexById(indexId);
            showSuccess(`Xóa chỉ số ${indexName}(${indexCode}) thành công`, 'Thành công', { life: 3000 });
            // Refresh từ server
            if (deviceId) queryClient.invalidateQueries({ queryKey: queryKeys.devices.testIndicesAll(deviceId) });
            return true;
        } catch {
            // API error toast handled globally by the axios interceptor
            return false;
        }
    };

    const handleTestIndexChange = (e: any) => {
        const selectedIndex = availableTestIndices.find((item) => item.code === e.value);
        if (selectedIndex) {
            setNewTestIndex({
                ...newTestIndex,
                test_index_code: selectedIndex.code,
                device_unit: selectedIndex.unit,
                test_index: selectedIndex._id
            });
        }
    };

    const handleAddTestIndex = async () => {
        setValidationTriggered(true);
        const errors = validate(newTestIndex);
        setValidationErrors(errors);
        if (Object.keys(errors).length > 0) return;
        if (!deviceId) {
            showError('Không tìm thấy ID thiết bị', 'Lỗi');
            return;
        }
        try {
            const DeviceTestIndex = {
                device_code: deviceData.device_code,
                device_test_index: newTestIndex.device_test_index,
                device_unit: newTestIndex.device_unit,
                convert_to: newTestIndex.convert_to,
                status: newTestIndex.status !== undefined ? newTestIndex.status : true,
                test_index: newTestIndex.test_index
            };
            await AddDeviceTestIndex(deviceId, DeviceTestIndex);
            showSuccess('Thêm chỉ số xét nghiệm thành công', 'Thành công', { life: 3000 });
            setValidationTriggered(false);
            setDisplayDialog(false);
            setNewTestIndex({
                device_code: '',
                device_test_index: '',
                device_unit: '',
                convert_to: 1.0,
                test_index_code: '',
                test_index: '',
                status: true
            });
            // Refresh từ server
            queryClient.invalidateQueries({ queryKey: queryKeys.devices.testIndicesAll(deviceId) });
        } catch {
            // API error toast handled globally by the axios interceptor
        }
    };

    const handleUpdateTestIndex = async () => {
        setValidationTriggered(true);
        if (!editingTestIndex?.device_test_index) {
            showError('Vui lòng nhập mã chỉ số trên thiết bị', 'Lỗi', { life: 3000 });
            return;
        }
        if (!editingTestIndex?.device_unit) {
            showError('Vui lòng nhập đơn vị trên thiết bị', 'Lỗi', { life: 3000 });
            return;
        }
        if (!editingTestIndex?.convert_to || editingTestIndex.convert_to <= 0) {
            showError('Hệ số chuyển đổi phải lớn hơn 0', 'Lỗi', { life: 3000 });
            return;
        }
        if (!editingTestIndex?.id || !deviceId) {
            showError('Không tìm thấy ID chỉ số hoặc thiết bị', 'Lỗi', { life: 3000 });
            return;
        }
        try {
            const updateData = {
                device_test_index: editingTestIndex.device_test_index,
                device_unit: editingTestIndex.device_unit,
                convert_to: editingTestIndex.convert_to,
                status: editingTestIndex.status !== undefined ? editingTestIndex.status : true
            };
            await UpdateDeviceTestIndex(deviceId, editingTestIndex.id, updateData);
            showSuccess('Cập nhật chỉ số xét nghiệm thành công', 'Thành công', { life: 3000 });
            setEditDialog(false);
            // Refresh từ server
            queryClient.invalidateQueries({ queryKey: queryKeys.devices.testIndicesAll(deviceId) });
        } catch {
            // API error toast handled globally by the axios interceptor
        }
    };

    return {
        deviceData,
        loading,
        deviceTestIndices,
        totalRecords,
        displayDialog,
        setDisplayDialog,
        loadingTestIndices,
        availableTestIndices,
        lazyParams,
        setLazyParams,
        handleSearch,
        newTestIndex,
        setNewTestIndex,
        editDialog,
        setEditDialog,
        editingTestIndex,
        setEditingTestIndex,
        validationTriggered,
        setValidationTriggered,
        validationErrors,
        setValidationErrors,
        handleEdit,
        handleDelete,
        handleDialogClose,
        handleTestIndexChange,
        handleAddTestIndex,
        handleUpdateTestIndex
    };
};
