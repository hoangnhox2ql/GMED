'use client';

import React from 'react';
import { BreadCrumb } from 'primereact/breadcrumb';
import { ADD_DEVICE_BREADCRUMB_ITEMS, BREADCRUMB_HOME, PAGE_TITLES } from '@/modules/device-management/constants/device.constant';
import AddDevicePipeline from '@/modules/device-management/components/device/AddDevicePipeline';

const AddConnection = () => {
    return (
        <>
            <BreadCrumb home={BREADCRUMB_HOME} model={ADD_DEVICE_BREADCRUMB_ITEMS} />
            <div className="card py-3">
                <div className="card-header">
                    <div className="card-icon pi pi-sitemap"></div>
                    <span className="card-title">{PAGE_TITLES.PAGE_ADD_DEVICE}</span>
                </div>
                <div className="card-body">
                    <AddDevicePipeline />
                </div>
            </div>
        </>
    );
};

export default AddConnection;
