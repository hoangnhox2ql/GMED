'use client';

import React from 'react';
import { useRouter } from 'next/navigation';

import { showConfirmDialog } from '@/layout/components/ConfirmDialogComponent';
import { HighlightStyles } from '@/layout/components/RowHighlightEffects';

import DeviceListTable from '@/modules/device-management/components/device/DeviceListTable';
import { useDeviceManagement } from '@/modules/device-management/hooks/useDeviceManagement';
import { DeviceData } from '@/modules/device-management/types/device.types';

import { getReturnUrl } from '@/modules/base/utils/base.utils';

const DeviceManagement = () => {
    const router = useRouter();
    const {
        devices,
        totalRecords,
        loading,
        lazyParams,
        setLazyParams,
        selectedSampleType,
        setSelectedSampleType,
        sampleTypeOptions,
        statusOptions,
        searchValue,
        setSearchValue,
        selectedStatus,
        setSelectedStatus,
        handleSearch,
        handleResetFilters,
        disconnectDeviceItem,
        connectDeviceItem,
        activateDeviceItem,
        deleteDeviceItem
    } = useDeviceManagement();

    const actionHandlers = {
        onEdit: (row: DeviceData) => {
            const returnUrl = getReturnUrl();
            const target = `/device_managements/${row._id}/edit-device-info${returnUrl ? `?returnUrl=${encodeURIComponent(returnUrl)}` : ''}`;
            router.push(target);
        },
        onConfig: (row: DeviceData) => {
            const returnUrl = getReturnUrl();
            const target = `/device_managements/${row._id}/edit-device-index${returnUrl ? `?returnUrl=${encodeURIComponent(returnUrl)}` : ''}`;
            router.push(target);
        },
        onDisconnect: (row: DeviceData) =>
            showConfirmDialog({
                message: `Bạn có chắc chắn muốn ngắt kết nối thiết bị "${row.device_name}" không?`,
                header: 'Xác nhận ngắt kết nối',
                icon: 'pi pi-exclamation-triangle',
                acceptClassName: 'p-button-danger',
                accept: () => disconnectDeviceItem(row._id!)
            }),
        onConnect: (row: DeviceData) =>
            showConfirmDialog({
                message: `Bạn có chắc chắn muốn kết nối thiết bị "${row.device_name}" không?`,
                header: 'Xác nhận kết nối thiết bị',
                icon: 'pi pi-exclamation-triangle',
                acceptClassName: 'p-button-success',
                accept: () => connectDeviceItem(row._id!)
            }),
        onActivate: (row: DeviceData) =>
            showConfirmDialog({
                message: `Bạn có chắc chắn muốn kích hoạt thiết bị "${row.device_name}" không?`,
                header: 'Xác nhận kích hoạt thiết bị',
                icon: 'pi pi-exclamation-triangle',
                acceptClassName: 'p-button-success',
                accept: () => activateDeviceItem(row._id!)
            }),
        onDelete: (row: DeviceData) =>
            showConfirmDialog({
                message: `Bạn có chắc chắn muốn xóa thiết bị "${row.device_name}" không?`,
                header: 'Xác nhận xóa thiết bị',
                icon: 'pi pi-exclamation-triangle',
                acceptClassName: 'p-button-danger',
                accept: () => deleteDeviceItem(row._id!)
            })
    };

    const onPage = (event: { first: number; rows: number }) => {
        const newPage = Math.floor(event.first / event.rows) + 1;
        setLazyParams((prev) => ({
            ...prev,
            page: newPage,
            first: event.first,
            rows: event.rows
        }));
    };

    const onSort = (event: any) => {
        setLazyParams((prev: any) => ({
            ...prev,
            sortField: event.sortField,
            sortOrder: event.sortOrder
        }));
    };

    return (
        <>
            <HighlightStyles />
            <DeviceListTable
                devices={devices}
                loading={loading}
                totalRecords={totalRecords}
                lazyParams={lazyParams}
                onPage={onPage}
                onSort={onSort}
                selectedSampleType={selectedSampleType}
                setSelectedSampleType={setSelectedSampleType}
                sampleTypeOptions={sampleTypeOptions}
                selectedStatus={selectedStatus}
                setSelectedStatus={setSelectedStatus}
                statusOptions={statusOptions}
                searchValue={searchValue}
                setSearchValue={setSearchValue}
                handleSearch={handleSearch}
                handleResetFilters={handleResetFilters}
                actionHandlers={actionHandlers}
            />
        </>
    );
};

export default DeviceManagement;
