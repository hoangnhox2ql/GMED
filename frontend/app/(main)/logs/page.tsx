'use client';

import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';

import React, { useEffect, useState } from 'react';

import { useQuery } from '@tanstack/react-query';

import { BreadCrumb } from 'primereact/breadcrumb';
import { Button } from 'primereact/button';
import { Column } from 'primereact/column';
import { DataTable } from 'primereact/datatable';
import { Dialog } from 'primereact/dialog';
import { Tooltip } from 'primereact/tooltip';

import { queryKeys } from '@/config/queryKeys';
import { getLogs } from '@/app/api/LogApi';

interface Log {
    _id: string;
    username: string;
    api: string;
    http_method: string;
    function_name: string;
    ip_address: string;
    os_name: string;
    os_ver: string;
    os_type: string;
    browser_name: string;
    browser_ver: string;
    browser_type: string;
    miscellany: {
        status: number;
        request_body: any;
        message: string;
    };
    created_at: string;
    updated_at: string;
}

const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
const breadcrumbItems = [{ label: 'Nhật kí hoạt động', to: '/logs' }];

const UserActivityLog = () => {
    const [selectedLog, setSelectedLog] = useState<Log | null>(null);
    const [dialogVisible, setDialogVisible] = useState(false);
    const [actionFilter, setActionFilter] = useState(null);
    const [functionFilter, setFunctionFilter] = useState(null);
    const [lazyState, setLazyState] = useState({
        first: 0,
        rows: 10,
        page: 1
    });

    // List fetch via TanStack Query — the lazyState page/rows live in the query
    // key, so onPage (which updates lazyState) triggers a refetch automatically.
    const { data, isLoading, isFetching, error } = useQuery({
        queryKey: queryKeys.logs.list({ page: lazyState.page, rows: lazyState.rows }),
        queryFn: () => getLogs(lazyState.page, lazyState.rows),
        placeholderData: (prev) => prev
    });

    const logs: Log[] = data?.data ?? [];
    const totalRecords = data?.total ?? 0;
    const loading = isLoading || isFetching;

    // Preserve the prior error behaviour (console.error). React Query v5 has no
    // onError option, so mirror it from the query 'error' here.
    useEffect(() => {
        if (error) {
            console.error('Error loading logs:', error);
        }
    }, [error]);

    const onPage = (event: any) => {
        const newLazyState = { ...lazyState, ...event, page: event.page + 1 };
        setLazyState(newLazyState);
    };

    const uniqueActions = Array.from(new Set(logs.map((log) => log.http_method))).map((action) => ({ label: action, value: action }));

    const uniqueFunctions = Array.from(new Set(logs.map((log) => log.function_name)))
        .filter((func) => func !== null && func !== '')
        .map((func) => ({ label: func, value: func }));

    const filteredLogs = logs.filter((log) => {
        return (!actionFilter || log.http_method === actionFilter) && (!functionFilter || log.function_name === functionFilter);
    });

    const formatDate = (value: string) => new Date(value).toLocaleString('vi-VN');

    const resetFilters = () => {
        setActionFilter(null);
        setFunctionFilter(null);
    };


    const moreInfoTemplate = (rowData: Log) => (
        <>
            <i
                className="pi pi-eye"
                style={{ cursor: 'pointer' }}
                onClick={() => {
                    setSelectedLog(rowData);
                    setDialogVisible(true);
                }}
                data-pr-tooltip="Xem chi tiết"
            />
            <Tooltip target=".pi-eye" />
        </>
    );

    const renderRequestBody = (requestBody: any) => {
        if (!requestBody) return 'Không có dữ liệu';
        return <pre className="whitespace-pre-wrap">{JSON.stringify(requestBody, null, 2)}</pre>;
    };

    return (

        <div className='main-layout'>
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />
            <div className="card p-m-3">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                    <div className="pi pi-list" style={{ fontSize: '2rem' }}></div>
                    <span style={{ fontSize: '2rem', fontWeight: '600', color: 'black' }}>Theo dõi nhật ký hoạt động</span>
                </div>
                <Button label="Đặt lại bộ lọc" icon="pi pi-filter-slash" className="p-button-outlined p-mb-3 mt-5 mb-5" onClick={resetFilters} />

                <DataTable
                    value={filteredLogs}
                    lazy
                    paginator
                    rows={lazyState.rows}
                    totalRecords={totalRecords}
                    first={lazyState.first}
                    onPage={onPage}
                    loading={loading}
                    stripedRows
                    showGridlines
                    className="p-datatable-gridlines"
                >
                    <Column field="_id" header="ID" style={{ width: '5%' }} />
                    <Column field="username" header="Tên người dùng" />
                    <Column field="http_method" header="Hành động" />
                    <Column field="function_name" header="Tên chức năng" />
                    <Column body={moreInfoTemplate} header="Chi tiết" style={{ width: '10%' }} bodyStyle={{ textAlign: 'center' }} />
                </DataTable>

                <Dialog header="Thông tin chi tiết" visible={dialogVisible} style={{ width: '50vw' }} onHide={() => setDialogVisible(false)}>
                    {selectedLog && (
                        <div className="space-y-4">
                            <p>
                                <strong>ID:</strong> {selectedLog._id}
                            </p>
                            <p>
                                <strong>Tên người dùng:</strong> {selectedLog.username}
                            </p>
                            <p>
                                <strong>Hành động:</strong> {selectedLog.http_method}
                            </p>
                            <p>
                                <strong>Tên chức năng:</strong> {selectedLog.function_name || 'Không có'}
                            </p>
                            <p>
                                <strong>API:</strong> {selectedLog.api}
                            </p>
                            <p>
                                <strong>IP:</strong> {selectedLog.ip_address}
                            </p>
                            <p>
                                <strong>Hệ điều hành:</strong> {selectedLog.os_name} {selectedLog.os_ver}
                            </p>
                            <p>
                                <strong>Loại HĐH:</strong> {selectedLog.os_type}
                            </p>
                            <p>
                                <strong>Trình duyệt:</strong> {selectedLog.browser_name} {selectedLog.browser_ver}
                            </p>
                            <p>
                                <strong>Loại trình duyệt:</strong> {selectedLog.browser_type}
                            </p>
                            <p>
                                <strong>Trạng thái:</strong> {selectedLog.miscellany.status}
                                {selectedLog.miscellany.status >= 200 && selectedLog.miscellany.status < 300 ? ' (Thành công)' : ' (Thất bại)'}
                            </p>
                            {selectedLog.miscellany.message && (
                                <p>
                                    <strong>Thông báo:</strong> {selectedLog.miscellany.message}
                                </p>
                            )}
                            <div>
                                <strong>Request Body:</strong>
                                {renderRequestBody(selectedLog.miscellany.request_body)}
                            </div>
                            <p>
                                <strong>Thời gian tạo:</strong> {formatDate(selectedLog.created_at)}
                            </p>
                            <p>
                                <strong>Thời gian cập nhật:</strong> {formatDate(selectedLog.updated_at)}
                            </p>
                        </div>
                    )}
                </Dialog>
            </div>
        </div>

    );
};

export default UserActivityLog;
