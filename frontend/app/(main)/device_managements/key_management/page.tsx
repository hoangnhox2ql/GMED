"use client";
import React from "react";
import { BreadCrumb } from "primereact/breadcrumb";
import ConfirmDialogComponent from "@/layout/components/ConfirmDialogComponent";

import { PAGE_NAME, BREADCRUMB_HOME, BREADCRUMB_ITEMS } from "@/modules/device-management/constants/key.constant";
import KeyManagement from "@/modules/device-management/components/key/KeyManagement";

const Page: React.FC = () => {
    return (
        <>
            <ConfirmDialogComponent />
            <BreadCrumb home={BREADCRUMB_HOME} model={BREADCRUMB_ITEMS} />
            <div className="card p-3">
                <div className="card-header">
                    <div className="card-icon pi pi-key"></div>
                    <span className="card-title">{PAGE_NAME}</span>
                </div>
                <div className="card-body">
                    <KeyManagement />
                </div>
            </div>
        </>
    );
};

export default Page;