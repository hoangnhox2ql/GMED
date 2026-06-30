"use client";
import React from "react";
import { BreadCrumb } from "primereact/breadcrumb";

import { TestCatalogueManager } from "@/modules/test-catagolue";
import { BREADCRUMB_ITEMS, BREADCRUMB_HOME, PAGE_NAME } from "@/modules/master-data/constants/test-catalogue";

const Page: React.FC = () => {
    return (
        <div className="main-layout">
            <BreadCrumb home={BREADCRUMB_HOME} model={BREADCRUMB_ITEMS} />
            <div className="card">
                <div className="card-header">
                    <div className="pi pi-list" style={{ fontSize: "2rem" }}></div>
                    <span style={{ fontSize: "2rem", fontWeight: "600", color: "black" }}>{PAGE_NAME}</span>
                </div>
                <TestCatalogueManager />
            </div>
        </div>
    );
};

export default Page;