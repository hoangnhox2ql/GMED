'use client';

import React from 'react';
import { Chart } from 'primereact/chart';
import ReportFilter, { FilterOption } from './ReportFilter';

interface ChatCardProps {
    // Common props
    title?: string;
    totalCount?: number;
    totalLabel?: string;
    dateRangeText?: string;
    chartData?: any;
    chartOptions?: any;

    // Filter options
    filterOptions?: {
        filterType: string;
        setFilterType: (value: string) => void;
        filterOptions: FilterOption[];
        filterLabel?: string;
        timeUnit: string;
        setTimeUnit: (value: string) => void;
        timeOptions: FilterOption[];
        timeUnitLabel?: string;
        startDate: Date | null;
        setStartDate: (date: Date | null) => void;
        endDate: Date | null;
        setEndDate: (date: Date | null) => void;
        dateRangeLabel?: string;
        onSearch: () => void;
        searchButtonLabel?: string;
    };

    // Pie chart specific props
    pieChartTitle?: string;
    pieChartData?: any;
    pieChartOptions?: any;
    pieChartTotalCount?: number;
    pieChartTotalLabel?: string;
    pieChartLastUpdated?: string;
}

const ChatCard: React.FC<ChatCardProps> = ({
    title,
    totalCount,
    totalLabel,
    dateRangeText,
    chartData,
    chartOptions,
    filterOptions,
    pieChartTitle,
    pieChartData,
    pieChartOptions,
    pieChartTotalCount,
    pieChartTotalLabel,
    pieChartLastUpdated
}) => {
    // Default pie chart data if not provided
    const defaultPieData = {
        labels: ['Dịch màng bụng', 'Mẫu nước tiểu', 'Dịch màng bụng', 'Dịch màng phổi', 'Dịch não tủy', 'Mẫu máu', 'Các loại mẫu khác'],
        datasets: [
            {
                data: [15, 20, 10, 12, 18, 30, 25],
                backgroundColor: [
                    '#8B0000', // Dịch màng bụng - dark red
                    '#FF6B00', // Mẫu nước tiểu - orange
                    '#FFCC00', // Dịch màng bụng - yellow
                    '#00CC66', // Dịch màng phổi - green
                    '#0066CC', // Dịch não tủy - blue
                    '#003366', // Mẫu máu - dark blue
                    '#CC99FF'  // Các loại mẫu khác - light purple
                ],
                hoverBackgroundColor: [
                    '#A52A2A',
                    '#FF8C40',
                    '#FFD740',
                    '#40D98C',
                    '#4080D9',
                    '#264D73',
                    '#D9B3FF'
                ]
            }
        ]
    };

    // Default pie chart options if not provided
    const textColor = '#495057';
    const defaultPieOptions = {
        plugins: {
            legend: {
                labels: {
                    color: textColor,
                    usePointStyle: true,
                    font: {
                        size: 12
                    },
                    boxWidth: 10,
                    padding: 15
                },
                position: 'right',
                align: 'start'
            },
            tooltip: {
                callbacks: {
                    label: (context: any) => {
                        const label = context.label || '';
                        const value = context.raw || 0;
                        const total = context.chart.data.datasets[0].data.reduce((a: number, b: number) => a + b, 0);
                        const percentage = Math.round((value / total) * 100);
                        return `${label}: ${percentage}%`;
                    }
                }
            }
        },
        cutout: '0%',
        responsive: true,
        maintainAspectRatio: false,
        layout: {
            padding: {
                left: 0,
                right: 100,
                top: 0,
                bottom: 0
            }
        }
    };

    // Default values
    const defaultPieChartTitle = "Tỷ lệ các danh mục mẫu xét nghiệm được tiếp nhận";
    const defaultPieChartTotalLabel = "Tổng số mẫu bệnh phẩm được tiếp nhận:";
    const defaultPieChartTotalCount = 2220;
    const defaultPieChartLastUpdated = "Dữ liệu tính đến: 15:00 20/04/2025";

    // Determine if we should show pie chart based on filter type and time unit
    const showPieChart = filterOptions?.filterType === 'theo-mau-benh-pham' && filterOptions?.timeUnit === 'theo-thang';
    return (
        <div>
            {filterOptions && (
                <ReportFilter
                    filterType={filterOptions.filterType}
                    setFilterType={filterOptions.setFilterType}
                    filterOptions={filterOptions.filterOptions}
                    filterLabel={filterOptions.filterLabel}

                    timeUnit={filterOptions.timeUnit}
                    setTimeUnit={filterOptions.setTimeUnit}
                    timeOptions={filterOptions.timeOptions}
                    timeUnitLabel={filterOptions.timeUnitLabel}

                    startDate={filterOptions.startDate}
                    setStartDate={filterOptions.setStartDate}
                    endDate={filterOptions.endDate}
                    setEndDate={filterOptions.setEndDate}
                    dateRangeLabel={filterOptions.dateRangeLabel}

                    onSearch={filterOptions.onSearch}
                    searchButtonLabel={filterOptions.searchButtonLabel}
                />
            )}

            {/* Results section */}
            <div className="card">
                <div className="mb-4">
                    <h2 className="text-900 font-bold text-xl md:text-3xl mb-2 text-center">{title}</h2>
                    {totalCount !== undefined && totalLabel && (
                        <div className="flex justify-content-between flex-wrap">
                            <div>
                                <div className="text-md font-bold mb-2">
                                    {totalLabel}
                                </div>
                                <div className="text-4xl font-bold text-primary mb-2" style={{ lineHeight: '1.2' }}>
                                    {totalCount}
                                </div>
                                {dateRangeText && (
                                    <div className="text-sm font-medium" style={{ color: '#e53935' }}>
                                        {dateRangeText}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Chart - Show line chart or pie chart based on filter type */}
                {showPieChart ? (
                    <div>
                        <div className="mb-4">
                            <h2 className="text-900 font-bold text-xl md:text-3xl mb-2 text-center">
                                {pieChartTitle || defaultPieChartTitle}
                            </h2>
                            <div className="flex justify-content-between flex-wrap">
                                <div>
                                    <div className="text-md font-bold mb-2">
                                        {pieChartTotalLabel || defaultPieChartTotalLabel}
                                    </div>
                                    <div className="text-4xl font-bold text-primary mb-2" style={{ lineHeight: '1.2' }}>
                                        {pieChartTotalCount?.toLocaleString() || defaultPieChartTotalCount.toLocaleString()}
                                    </div>
                                    <div className="text-sm font-medium" style={{ color: '#e53935' }}>
                                        {pieChartLastUpdated || defaultPieChartLastUpdated}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div style={{ height: '100%', position: 'relative' }}>
                            <Chart
                                type="pie"
                                data={pieChartData || defaultPieData}
                                options={pieChartOptions || defaultPieOptions}
                            />
                        </div>
                    </div>
                ) : (
                    <div style={{ height: '100%' }}>
                        {chartData && chartOptions && (
                            <Chart type="line" data={chartData} options={chartOptions} />
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default ChatCard;