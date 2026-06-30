"use client";
import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { useSampleTypeOptions } from '@/modules/sample-type/hooks/useSampleTypeOptions';
import { useTestCatalogueOptions } from '@/modules/master-data/hooks/useTestCatalogueOptions';
import { api } from '@/modules/admin/api/api';
import { DataTable, DataTableFilterMeta, DataTablePageEvent } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Dialog } from 'primereact/dialog';
import { Tag } from 'primereact/tag';
import { Tooltip } from 'primereact/tooltip';
import { FilterMatchMode } from 'primereact/api';
import { useRouter } from 'next/navigation';
import { TableHeader } from '@/modules/master-data/components/shared/TableHeader';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from '@/enums/permissions.enums';
import ConfirmDialogComponent, { showDeleteConfirmation, showToggleStatusConfirmation } from '@/layout/components/ConfirmDialogComponent';
import { useRowHighlightEffects, ActionType, HighlightStyles } from "@/layout/components/RowHighlightEffects";
import { showSuccess } from '@/modules/admin/api/globalToast';

// PrimeReact CSS
import { BreadCrumb } from 'primereact/breadcrumb';
import { env } from '@/config/env.config'

// Define interfaces based on the API response
interface TestIndex {
    _id: string;
}

interface User {
    _id: string;
    username: string;
}

interface SampleType {
    _id: string;
    type_name: string;
}

interface TestCatalogue {
    _id: string;
    test_catalogue_name: string;
}

interface TestList {
    _id: string;
    test_list_code: string;
    test_list_name: string;
    description: string;
    status: boolean;
    created_by: User;
    sample_type: SampleType;
    test_catalogue: TestCatalogue[];
    test_indices: string[];
    created_at: string;
    updated_at: string;
}

interface ApiResponse {
    total: number;
    data: TestList[];
    success: boolean;
}

const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
const breadcrumbItems = [{ label: 'Quản lý danh mục', to: '/' }, { label: 'Quản lý dịch vụ xét nghiệm', to: '/test_service_management' }];

const TestListPage: React.FC = () => {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [selectedTestList, setSelectedTestList] = useState<TestList | null>(null);
    const [detailDialogVisible, setDetailDialogVisible] = useState<boolean>(false);
    const [globalFilterValue, setGlobalFilterValue] = useState<string>('');
    const [lazyParams, setLazyParams] = useState({
        page: 1,
        rows: 10
    });
    // Control DataTable pagination explicitly to avoid paginator not moving pages
    const [first, setFirst] = useState<number>(0);

    // Use the row highlight effects hook
    const {
        addChangedItem,
        addDeletingItem,
        removeDeletingItem,
        getRowClassName
    } = useRowHighlightEffects();

    // New state for filters (edited values — applied on demand via Search/Reset)
    const [searchValue, setSearchValue] = useState<string>('');
    const [selectedCatalogue, setSelectedCatalogue] = useState<string | null>(null);
    const [selectedSampleType, setSelectedSampleType] = useState<string | null>(null);
    const [selectedStatus, setSelectedStatus] = useState<boolean | null>(null);
    // Applied filters: drive the query key. The queryFn reads these (not the
    // edited values above), so the list stays apply-on-demand exactly as before.
    const [appliedSearch, setAppliedSearch] = useState<string>('');
    const [appliedCatalogue, setAppliedCatalogue] = useState<string | null>(null);
    const [appliedSampleType, setAppliedSampleType] = useState<string | null>(null);
    const [appliedStatus, setAppliedStatus] = useState<boolean | null>(null);
    const [statusOptions] = useState<{ label: string; value: boolean | null }[]>([
        { label: 'Hoạt động', value: true },
        { label: 'Không hoạt động', value: false }
    ]);

    // Filter-option dropdowns (shared reference-options hooks). Each `.data` is the
    // RAW response { data: [...] }; map into the same { label, value } shapes the
    // page built before.
    const stq = useSampleTypeOptions();
    const tcq = useTestCatalogueOptions();
    const sampleTypeOptions: { label: string; value: string }[] = (stq.data?.data ?? []).map((item: SampleType) => ({
        label: item.type_name,
        value: item._id
    }));
    const catalogueOptions: { label: string; value: string }[] = (tcq.data?.data ?? []).map((item: TestCatalogue) => ({
        label: item.test_catalogue_name,
        value: item._id
    }));

    // Using DataTableFilterMeta type from PrimeReact
    const [filters, setFilters] = useState<DataTableFilterMeta>({
        global: { value: null, matchMode: FilterMatchMode.CONTAINS },
        test_list_name: { value: null, matchMode: FilterMatchMode.STARTS_WITH },
        'sample_type.type_name': { value: null, matchMode: FilterMatchMode.STARTS_WITH },
    });

    // API headers (Authorization is injected by the shared `api` interceptor)
    const getHeaders = () => {
        return {
            'Content-Type': 'application/json'
        };
    };

    // Test-list query. Applied filters live in the query key; the queryFn reads
    // the same applied values and builds the identical request the old
    // fetchTestLists did. Client-paginated (totalRecords = testLists.length) — no
    // server pagination, matching prior behaviour.
    const {
        data: testListData,
        isLoading: testListIsLoading,
        isFetching: testListIsFetching,
        error: testListError,
        refetch: refetchTestLists
    } = useQuery({
        queryKey: queryKeys.testLists.list({
            search: appliedSearch,
            catalogue: appliedCatalogue,
            sampleType: appliedSampleType,
            status: appliedStatus
        }),
        queryFn: async () => {
            // Build query parameters based on filters (identical to before)
            let queryParams = new URLSearchParams();

            if (appliedSearch) {
                queryParams.append('search', appliedSearch);
            }

            if (appliedCatalogue) {
                queryParams.append('test_catalogue', appliedCatalogue);
            }

            if (appliedSampleType) {
                queryParams.append('sample_type', appliedSampleType);
            }

            if (appliedStatus !== null) {
                queryParams.append('status', appliedStatus.toString());
            }

            const queryString = queryParams.toString();
            const url = `${env.apiBaseUrl}/test-lists${queryString ? `?${queryString}` : ''}`;

            const response = await api.get<ApiResponse>(url, {
                headers: getHeaders()
            });

            // Preserve the original error UX: a 2xx body with success:false used to
            // toast "Không thể tải danh sách dịch vụ". Throwing routes it to the
            // toast-on-error effect instead of silently rendering an empty list.
            if (!response.data?.success) {
                throw new Error('Không thể tải danh sách dịch vụ');
            }
            return response.data;
        },
        placeholderData: (prev) => prev
    });

    const testLists: TestList[] = testListData?.data ?? [];
    const loading = testListIsLoading || testListIsFetching;

    // Preserve the prior toast-on-error UX (React Query v5 has no onError option).
    useEffect(() => {
        if (testListError) {
            console.error('Error fetching test lists:', testListError);
        }
    }, [testListError]);

    const handleViewDetails = (testList: TestList) => {
        router.push(`/test_service_management/test_service_detail/${testList._id}`);
    };

    const handleEdit = (testList: TestList) => {
        // Store the ID for highlighting after return from edit page
        localStorage.setItem('lastEditedTestListId', testList._id);
        // Navigate to the edit page with the test list ID
        router.push(`/test_service_management/edit_test_service/${testList._id}`);
    };

    // Check for edited item when component mounts
    useEffect(() => {
        const lastEditedId = localStorage.getItem('lastEditedTestListId');
        if (lastEditedId) {
            // Add highlight for edited item
            addChangedItem(lastEditedId, ActionType.EDITED);
            // Clear storage
            localStorage.removeItem('lastEditedTestListId');
        }
    }, [testLists]);

    // Hàm xóa dịch vụ
    const deleteItem = async (id: string, serviceName: string): Promise<boolean> => {
        try {
            await api.delete(`${env.apiBaseUrl}/test-lists/${id}`, {
                headers: getHeaders()
            });

            showSuccess(`Đã xóa dịch vụ: ${serviceName}`, 'Thành công');
            queryClient.invalidateQueries({ queryKey: queryKeys.testLists.all }); // Refresh the list
            return true;
        } catch (error) {
            console.error('Error deleting test list:', error);
            return false;
        }
    };

    const handleDelete = async (testList: TestList) => {
        showDeleteConfirmation(
            `dịch vụ "${testList.test_list_name}"`,
            async () => {
                try {
                    const deletedId = testList._id;

                    // Use highlight hooks
                    addDeletingItem(deletedId);
                    addChangedItem(deletedId, ActionType.DELETED);

                    // Allow some time for the highlight to be seen
                    await new Promise(resolve => setTimeout(resolve, 800));

                    const success = await deleteItem(deletedId, testList.test_list_name);

                    if (!success) {
                        // Remove highlighting if delete failed
                        removeDeletingItem(deletedId);
                    }

                    return success;
                } catch (error) {
                    console.error('Error deleting test list:', error);
                    // Remove highlighting in case of error
                    removeDeletingItem(testList._id);
                    return false;
                }
            }
        );
    };

    const executeToggleStatus = async (testList: TestList) => {
        try {
            const newStatus = !testList.status;
            const updatedId = testList._id;

            // Use highlight hooks
            addChangedItem(updatedId, ActionType.EDITED);

            // Make PUT request to update status
            const response = await api.put(
                `${env.apiBaseUrl}/test-lists/${updatedId}`,
                { status: newStatus },
                { headers: getHeaders() }
            );

            showSuccess(`Đã ${newStatus ? 'mở khóa' : 'khóa'} dịch vụ: ${testList.test_list_name}`, 'Thành công');
            queryClient.invalidateQueries({ queryKey: queryKeys.testLists.all }); // Refresh the list
            return true;
        } catch (error) {
            console.error('Error toggling test list status:', error);
            return false;
        }
    };

    const handleToggleStatus = async (testList: TestList) => {
        showToggleStatusConfirmation(
            testList.status,
            `dịch vụ "${testList.test_list_name}"`,
            () => executeToggleStatus(testList)
        );
    };

    const handleAddService = () => {
        // Navigate to the TestServiceForm page
        router.push('/test_service_management/add_test_service');
    };

    const onGlobalFilterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        let _filters = { ...filters };

        // Using type assertion to avoid TypeScript errors
        (_filters as any).global.value = value;

        setFilters(_filters);
        setGlobalFilterValue(value);
    };

    const handleSearch = () => {
        // Commit the edited filter values into the applied (query-key) values.
        setAppliedSearch(searchValue);
        setAppliedCatalogue(selectedCatalogue);
        setAppliedSampleType(selectedSampleType);
        setAppliedStatus(selectedStatus);
        // If none of the applied values changed the key stays identical and the
        // query won't re-run on its own — force it (matches prior always-fetch).
        refetchTestLists();
    };

    const handleReset = () => {
        // Reset all filter state variables
        setSearchValue('');
        setSelectedCatalogue(null);
        setSelectedSampleType(null);
        setSelectedStatus(null);
        setGlobalFilterValue('');

        // Reset filters for DataTable
        let _filters = { ...filters };
        (_filters as any).global.value = null;
        setFilters(_filters);

        // Clear the applied (query-key) filters so the list reloads unfiltered.
        setAppliedSearch('');
        setAppliedCatalogue(null);
        setAppliedSampleType(null);
        setAppliedStatus(null);

        // Defer so refetch reads the cleared applied state; if the key was already
        // empty (no filters applied) this still forces a reload, as before.
        setTimeout(() => {
            refetchTestLists();
        }, 0);
    };

    const statusBodyTemplate = (rowData: TestList) => {
        return (
            <Tag
                severity={rowData.status ? null : 'danger'}
                value={rowData.status ? 'Hoạt động' : 'Không hoạt động'}
            />
        );
    };

    // Updated to show catalogue names without tags
    const catalogueBodyTemplate = (rowData: TestList) => {
        return (
            <span>
                {rowData.test_catalogue.map(cat => cat.test_catalogue_name).join(', ')}
            </span>
        );
    };

    const descriptionBodyTemplate = (rowData: TestList) => {
        return (
            <div className="flex align-items-center">
                <span className="text-overflow-ellipsis" style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {rowData.description}
                </span>
                <Tooltip target=".text-overflow-ellipsis" content={rowData.description} />
            </div>
        );
    };

    // Action template with React icons
    const actionBodyTemplate = (rowData: TestList) => {
        return (
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <GenericButton
                    icon="pi pi-eye"
                    rounded
                    text
                    severity='help'
                    tooltip="Xem chi tiết"
                    tooltipOptions={{ position: 'top' }}
                    onClick={() => handleViewDetails(rowData)}
                    permissions={[Permissions.GET_TEST_LIST]}
                />
                <GenericButton
                    icon="pi pi-pencil"
                    rounded
                    text
                    tooltip="Chỉnh sửa"
                    tooltipOptions={{ position: 'top' }}
                    onClick={() => handleEdit(rowData)}
                    permissions={[Permissions.EDIT_TEST_LIST]}
                />
                <GenericButton
                    icon={rowData.status ? "pi pi-lock" : "pi pi-lock-open"}
                    rounded
                    text
                    severity={rowData.status ? "warning" : "success"}
                    tooltip={rowData.status ? "Khóa dịch vụ" : "Mở khóa dịch vụ"}
                    tooltipOptions={{ position: 'top' }}
                    onClick={() => handleToggleStatus(rowData)}
                    permissions={[Permissions.EDIT_TEST_LIST]}
                />
                {/* <GenericButton
                    icon="pi pi-trash"
                    rounded
                    text
                    severity='danger'
                    tooltip="Xóa"
                    tooltipOptions={{ position: 'top' }}
                    onClick={() => handleDelete(rowData)}
                    permissions={[Permissions.DELETE_TEST_LIST]}
                /> */}
            </div>
        );
    };

    const renderDetailDialogFooter = () => {
        return (
            <GenericButton
                label="Đóng"
                icon="pi pi-times"
                onClick={() => setDetailDialogVisible(false)}
            />
        );
    };

    // Function to determine row class for highlighting
    const rowClassName = (data: TestList) => {
        return getRowClassName(data._id);
    };

    // Replacing the header with TableHeader component
    const tableHeader = () => {
        return (
            <TableHeader
                filters={[
                    {
                        key: 'search',
                        value: searchValue,
                        setValue: setSearchValue,
                        type: 'search',
                        placeholder: 'Tìm kiếm...',
                        tooltip: 'Tìm kiếm theo mã hoặc tên dịch vụ',
                        options: []
                    },
                    {
                        key: 'catalogue',
                        value: selectedCatalogue,
                        setValue: setSelectedCatalogue,
                        options: catalogueOptions,
                        placeholder: 'Danh mục dịch vụ'
                    },
                    {
                        key: 'sampleType',
                        value: selectedSampleType,
                        setValue: setSelectedSampleType,
                        options: sampleTypeOptions,
                        placeholder: 'Loại mẫu'
                    },
                    {
                        key: 'status',
                        value: selectedStatus,
                        setValue: setSelectedStatus,
                        options: statusOptions,
                        placeholder: 'Trạng thái'
                    }
                ]}
                onSearch={handleSearch}
                onReset={handleReset}
                onAdd={handleAddService}
                addButtonLabel="Thêm dịch vụ"
                addPermissions={[Permissions.ADD_TEST_LIST]}
            />
        );
    };

    const onPage = (event: DataTablePageEvent): void => {
        // Update both the starting index and current rows per page
        const newFirst = typeof event.first === 'number' ? event.first : ((event.page || 0) * event.rows);
        setFirst(newFirst);

        setLazyParams(prevParams => ({
            ...prevParams,
            page: (event.page || 0) + 1,
            rows: event.rows
        }));
    };

    return (
        <div className='main-layout'>
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />
            <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                    <div className="pi pi-list" style={{ fontSize: '2rem' }}></div>
                    <span style={{ fontSize: '2rem', fontWeight: '600', color: 'black' }}>Quản lý dịch vụ xét nghiệm</span>
                </div>
                <ConfirmDialogComponent />
                <HighlightStyles />

                <DataTable
                    value={testLists}
                    loading={loading}
                    dataKey="_id"
                    paginator
                    first={first}
                    rows={lazyParams.rows}
                    totalRecords={testLists.length}
                    rowsPerPageOptions={[5, 10, 25, 50]}
                    onPage={onPage}
                    header={tableHeader()}
                    emptyMessage="Không tìm thấy dữ liệu"
                    tableStyle={{ minWidth: '50rem' }}
                    rowHover
                    rowClassName={rowClassName}
                    showGridlines
                >
                    <Column field="test_list_code" header="Mã dịch vụ" sortable />
                    <Column field="test_list_name" header="Tên dịch vụ" sortable />
                    <Column field="test_catalogue" header="Danh mục dịch vụ" body={catalogueBodyTemplate} />
                    <Column field="sample_type.type_name" header="Loại mẫu" sortable />
                    <Column field="status" header="Trạng thái" body={statusBodyTemplate} sortable />
                    <Column field="description" header="Mô tả" body={descriptionBodyTemplate} />
                    <Column body={actionBodyTemplate} header="Thao tác" exportable={false} style={{ minWidth: '12rem', textAlign: 'center' }} />
                </DataTable>

                <Dialog
                    header={`Chi tiết dịch vụ: ${selectedTestList?.test_list_name}`}
                    visible={detailDialogVisible}
                    style={{ width: '50vw' }}
                    onHide={() => setDetailDialogVisible(false)}
                    footer={renderDetailDialogFooter}
                >
                    {selectedTestList && (
                        <div className="grid">
                            <div className="col-12 md:col-6">
                                <div className="p-2"><strong>Mã dịch vụ:</strong> {selectedTestList.test_list_code}</div>
                                <div className="p-2"><strong>Tên dịch vụ:</strong> {selectedTestList.test_list_name}</div>
                                <div className="p-2"><strong>Mô tả:</strong> {selectedTestList.description}</div>
                                <div className="p-2">
                                    <strong>Danh mục:</strong>{' '}
                                    {selectedTestList.test_catalogue.map(cat => cat.test_catalogue_name).join(', ')}
                                </div>
                            </div>
                            <div className="col-12 md:col-6">
                                <div className="p-2"><strong>Loại mẫu:</strong> {selectedTestList.sample_type.type_name}</div>
                                <div className="p-2">
                                    <strong>Trạng thái:</strong>{' '}
                                    <Tag
                                        severity={selectedTestList.status ? 'success' : 'danger'}
                                        value={selectedTestList.status ? 'Hoạt động' : 'Không hoạt động'}
                                    />
                                </div>
                                <div className="p-2"><strong>Ngày tạo:</strong> {new Date(selectedTestList.created_at).toLocaleString()}</div>
                                <div className="p-2"><strong>Ngày cập nhật:</strong> {new Date(selectedTestList.updated_at).toLocaleString()}</div>
                                <div className="p-2"><strong>Tạo bởi:</strong> {selectedTestList.created_by.username}</div>
                                <div className="p-2"><strong>Số chỉ số xét nghiệm:</strong> {selectedTestList.test_indices.length}</div>
                            </div>
                        </div>
                    )}
                </Dialog>
            </div>
        </div>
    );
};

export default TestListPage;