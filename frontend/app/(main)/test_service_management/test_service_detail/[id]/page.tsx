// app/test_service_management/test_service_detail/[id]/page.tsx
'use client';

import TestServiceForm from "@/layout/forms/TestService/TestServiceForm";
import { BreadCrumb } from "primereact/breadcrumb";
import { useRouter } from "next/navigation";

const TestServiceDetailPage = () => {
    const router = useRouter();

    const breadcrumbHome = {
        icon: 'pi pi-home',
        command: () => router.push('/')
    };

    const breadcrumbItems = [
        {
            label: 'Quản lý dịch vụ xét nghiệm',
            command: () => router.push('/test_service_management')
        },
        {
            label: 'Chi tiết dịch vụ xét nghiệm'
        }
    ];

    return (
        <div className="layout-main">
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />

            <TestServiceForm title="Chi tiết dịch vụ xét nghiệm" readOnly={true} />
        </div>
    );
}

export default TestServiceDetailPage;
