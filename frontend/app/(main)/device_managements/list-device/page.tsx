'use client';
import React from 'react';
import { BreadCrumb } from 'primereact/breadcrumb';
import ConfirmDialogComponent from '@/layout/components/ConfirmDialogComponent';
import { BREADCRUMB_HOME, LIST_DEVICE_BREADCRUMB_ITEMS, PAGE_TITLES } from '@/modules/device-management/constants/device.constant';
import DeviceManagement from '@/modules/device-management/components/device/DeviceManagement';

const Page: React.FC = () => {
    return (
        <>
            <ConfirmDialogComponent />
            <BreadCrumb home={BREADCRUMB_HOME} model={LIST_DEVICE_BREADCRUMB_ITEMS} />
            <div className="card p-3">
                <div className="card-header">
                    <div className="card-icon pi pi-th-large"></div>
                    <span className="card-title">{PAGE_TITLES.PAGE_DEVICE_LIST}</span>
                </div>
                <div className="card-body">
                    <DeviceManagement />
                </div>
            </div>
        </>
    );
};

export default Page;
