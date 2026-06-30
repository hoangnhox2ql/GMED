"use client";
import React from "react";
import { TestIndexTable } from "@/modules/test-indicators";
import { BreadCrumb } from "primereact/breadcrumb";
import { BREADCRUMB_HOME, BREADCRUMB_ITEMS, PAGE_NAME } from '@/modules/test-indicators/constants/test-indicators-constants';

const TestIndexPage: React.FC = () => {
    return (

        <div className="layout-main">
            <BreadCrumb model={BREADCRUMB_ITEMS} home={BREADCRUMB_HOME}/>

            <div className="card">
                <div className="card-header">
                    <div className="pi pi-th-large" style={{ fontSize: "2rem" }}></div>
                    <span style={{ fontSize: "2rem", fontWeight: "600", color: "black" }}>{PAGE_NAME}</span>
                </div>
                <TestIndexTable />
            </div>

        </div>

    );
};

export default TestIndexPage;