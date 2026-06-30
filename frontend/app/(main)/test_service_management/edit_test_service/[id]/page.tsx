// app/test_service_management/edit_test_service/[id]/page.tsx
'use client';

import TestServiceForm from "@/layout/forms/TestService/TestServiceForm";
import { BreadCrumb } from "primereact/breadcrumb";
import { useRouter } from "next/navigation";

const EditTestServicePage = () => {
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
            label: 'Sửa dịch vụ xét nghiệm'
        }
    ];

    return (
        <div className="layout-main">
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />

            <TestServiceForm title="Sửa dịch vụ xét nghiệm" />
        </div>
    );
}

export default EditTestServicePage;
