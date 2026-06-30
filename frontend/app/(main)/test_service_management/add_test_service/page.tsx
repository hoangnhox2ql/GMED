"use client"
import TestServiceForm from "@/layout/forms/TestService/TestServiceForm";
import { BreadCrumb } from "primereact/breadcrumb";

const page = () => {
    const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
    const breadcrumbItems = [{ label: 'Quản lý dịch vụ xét nghiệm', to: '/test_service_management' }, { label: 'Thêm dịch vụ xét nghiệm', to: '/test_service_management/add_test_service' }];
    return (

        <div className="layout-main">
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />

            <TestServiceForm title="Thêm dịch vụ xét nghiệm" />

        </div>
    )
}

export default page;