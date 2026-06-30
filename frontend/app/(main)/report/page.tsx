'use client';

import React from 'react';
import { BreadCrumb } from 'primereact/breadcrumb';
import {
    BREADCRUMB_HOME,
    REPORT_BREADCRUMB_ITEMS,
    PAGE_TITLES,
    REPORT_NAVIGATION_CARDS
} from '@/modules/reports/constants/report.constants';
import { ReportNavigationCard } from '@/modules/reports/components';

const ReportPage = () => {
    // Breadcrumb setup
    const breadcrumbHome = BREADCRUMB_HOME;
    const breadcrumbItems = [{ label: PAGE_TITLES.REPORT_DASHBOARD }];

    return (
        <div className="layout-main" style={{ overflowX: 'hidden' }}>
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />

            <div className="card mb-4">
                <h2 className="text-2xl font-bold mb-4">{PAGE_TITLES.REPORT_DASHBOARD}</h2>
                <p className="mb-4 text-gray-600">Chọn loại báo cáo thống kê bạn muốn xem:</p>
            </div>

            {/* Navigation Cards */}
            <div className="grid mb-4">
                {REPORT_NAVIGATION_CARDS.map((card, index) => (
                    <ReportNavigationCard
                        key={index}
                        href={card.href}
                        icon={card.icon}
                        title={card.title}
                        description={card.description}
                    />
                ))}
            </div>
        </div>
    );
};

export default ReportPage;