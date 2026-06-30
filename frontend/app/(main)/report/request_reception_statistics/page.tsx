'use client';

import React, { useState, useEffect } from 'react';
import { BreadCrumb } from 'primereact/breadcrumb';
import { ProgressSpinner } from 'primereact/progressspinner';
import { useQuery } from '@tanstack/react-query';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';
import { queryKeys } from '@/config/queryKeys';
import ChatHeader from '../../../../layout/components/reportComponent/ChatHeader';
import ChatCard from '../../../../layout/components/reportComponent/ChatCard';
import { GetTestRequestStats } from '@/app/api/TestRequestStatsApi';

// Applied (apply-on-demand) query params: set only when the user clicks
// "Xem Thống Kê". Snapshots the date/time-unit state at search time so the
// chart recompute stays consistent with what was actually queried.
type AppliedParams = {
    groupBy: 'day' | 'month';
    startDate?: string;
    endDate?: string;
    type: 'request' | 'sample';
    // snapshot of the UI state at search time (used for chart recompute / labels)
    startDateObj: Date;
    endDateObj: Date;
    timeUnit: string;
};

const RequestReceptionStatisticsPage = () => {
    // Breadcrumb setup
    const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
    const breadcrumbItems = [
        { label: 'Báo cáo thống kê', to: '/report' },
        { label: 'Thống kê yêu cầu tiếp nhận' }
    ];

    // State for filter options
    const [filterType, setFilterType] = useState('theo-chi-dinh');
    const [timeUnit, setTimeUnit] = useState('theo-thang');
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);

    // State for API data
    const [appliedParams, setAppliedParams] = useState<AppliedParams | null>(null);
    const [totalRequests, setTotalRequests] = useState(0);
    const [chartData, setChartData] = useState<any>(null);
    const [chartOptions, setChartOptions] = useState<any>(null);
    const [pieChartData, setPieChartData] = useState<any>(null);
    const [dateRangeText, setDateRangeText] = useState<string>('');

    // Apply-on-demand stats query (TanStack Query). enabled only once the user
    // has clicked search (appliedParams set). placeholderData keeps the previous
    // result on the screen while a repeat search refetches.
    const { data, isLoading, isFetching, refetch, error } = useQuery({
        queryKey: queryKeys.reports.stats('request-stats', appliedParams),
        queryFn: () =>
            GetTestRequestStats({
                groupBy: appliedParams!.groupBy,
                startDate: appliedParams!.startDate,
                endDate: appliedParams!.endDate,
                type: appliedParams!.type
            }),
        enabled: !!appliedParams,
        placeholderData: (prev) => prev
    });

    // Matches the page's prior unpacking (`response.data || []`).
    const apiData = data?.data ?? [];
    const loading = isLoading || isFetching;

    // Function to update chart data based on API response. The date/time-unit
    // inputs are passed explicitly (snapshot from appliedParams) so the chart
    // stays consistent with what was actually queried.
    const updateChartData = (apiData: any[], startDate: Date, endDate: Date, timeUnit: string) => {
        if (!startDate || !endDate) return;

        // If no data, show empty chart with appropriate message
        if (!apiData || apiData.length === 0) {
            const documentStyle = getComputedStyle(document.documentElement);
            const textColor = documentStyle.getPropertyValue('--text-color');
            const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary');
            const surfaceBorder = documentStyle.getPropertyValue('--surface-border');

            const emptyData = {
                labels: ['Không có dữ liệu trong khoảng thời gian này'],
                datasets: [
                    {
                        label: 'Hoàn thành thủ tục',
                        backgroundColor: '#0243EC',
                        borderColor: '#0243EC',
                        data: [0],
                        fill: false,
                        tension: 0.4
                    },
                    {
                        label: 'Không hoàn thành thủ tục',
                        backgroundColor: documentStyle.getPropertyValue('--red-500'),
                        borderColor: documentStyle.getPropertyValue('--red-500'),
                        data: [0],
                        fill: false,
                        tension: 0.4
                    }
                ]
            };

            const options = {
                maintainAspectRatio: false,
                aspectRatio: 0.6,
                plugins: {
                    legend: {
                        labels: {
                            color: textColor
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: {
                            color: textColorSecondary
                        },
                        grid: {
                            color: surfaceBorder
                        }
                    },
                    y: {
                        ticks: {
                            color: textColorSecondary
                        },
                        grid: {
                            color: surfaceBorder
                        }
                    }
                }
            };

            setChartData(emptyData);
            setChartOptions(options);
            return;
        }

        const documentStyle = getComputedStyle(document.documentElement);
        const textColor = documentStyle.getPropertyValue('--text-color');
        const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary');
        const surfaceBorder = documentStyle.getPropertyValue('--surface-border');

        // Create maps for completed and cancelled data points
        const completedMap = new Map();
        const cancelledMap = new Map();

        apiData.forEach(item => {
            completedMap.set(item.date, item.completed);
            cancelledMap.set(item.date, item.cancelled);
        });

        // Generate complete date range with zero values for missing dates
        const completeData = [];
        const currentDate = new Date(startDate.getTime());

        // Function to format date as YYYY-MM-DD
        const formatDateString = (date: Date): string => {
            return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        };

        // Generate all dates in the range
        if (timeUnit === 'theo-thang') {
            // For monthly view, we need to handle months differently
            // Set to first day of the month for start date
            currentDate.setDate(1);

            // Loop through each month
            while (currentDate <= endDate) {
                const year = currentDate.getFullYear();
                const month = currentDate.getMonth() + 1;
                const monthKey = `${year}-${String(month).padStart(2, '0')}-01`;

                // Find all data points for this month and sum them
                let monthlyCompleted = 0;
                let monthlyCancelled = 0;

                apiData.forEach(item => {
                    const itemDate = new Date(item.date);
                    if (itemDate.getFullYear() === year && itemDate.getMonth() === month - 1) {
                        monthlyCompleted += item.completed;
                        monthlyCancelled += item.cancelled;
                    }
                });

                completeData.push({
                    date: monthKey,
                    completed: monthlyCompleted,
                    cancelled: monthlyCancelled
                });

                // Move to the next month
                currentDate.setMonth(currentDate.getMonth() + 1);
            }
        } else {
            // Daily mode - include every day
            while (currentDate <= endDate) {
                const dateString = formatDateString(currentDate);

                completeData.push({
                    date: dateString,
                    completed: completedMap.get(dateString) || 0,
                    cancelled: cancelledMap.get(dateString) || 0
                });

                // Move to the next day
                currentDate.setDate(currentDate.getDate() + 1);
            }
        }

        // Sort data by date
        const sortedData = completeData.sort((a, b) => {
            return new Date(a.date).getTime() - new Date(b.date).getTime();
        });

        // Format labels based on time unit
        const labels = sortedData.map(item => {
            const date = new Date(item.date);
            if (timeUnit === 'theo-thang') {
                return `Tháng ${date.getMonth() + 1}/${date.getFullYear()}`;
            } else {
                return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
            }
        });

        // Create chart data
        const data = {
            labels,
            datasets: [
                {
                    label: 'Hoàn thành thủ tục',
                    backgroundColor: '#0243EC',
                    borderColor: '#0243EC',
                    data: sortedData.map(item => item.completed),
                    fill: false,
                    tension: 0.4
                },
                {
                    label: 'Không hoàn thành thủ tục',
                    backgroundColor: documentStyle.getPropertyValue('--red-500'),
                    borderColor: documentStyle.getPropertyValue('--red-500'),
                    data: sortedData.map(item => item.cancelled),
                    fill: false,
                    tension: 0.4
                }
            ]
        };

        // Chart options
        const options = {
            maintainAspectRatio: false,
            aspectRatio: 0.6,
            plugins: {
                legend: {
                    labels: {
                        color: textColor
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: textColorSecondary
                    },
                    grid: {
                        color: surfaceBorder
                    }
                },
                y: {
                    ticks: {
                        color: textColorSecondary
                    },
                    grid: {
                        color: surfaceBorder
                    }
                }
            }
        };

        setChartData(data);
        setChartOptions(options);
    };

    // Initialize chart options on component mount
    useEffect(() => {
        const documentStyle = getComputedStyle(document.documentElement);
        const textColor = documentStyle.getPropertyValue('--text-color');
        const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary');
        const surfaceBorder = documentStyle.getPropertyValue('--surface-border');

        // Initial empty chart data with placeholder message
        const initialData = {
            labels: ['Chưa có dữ liệu'],
            datasets: [
                {
                    label: 'Hoàn thành thủ tục',
                    backgroundColor: '#0243EC',
                    borderColor: '#0243EC',
                    data: [0],
                    fill: false,
                    tension: 0.4
                },
                {
                    label: 'Không hoàn thành thủ tục',
                    backgroundColor: documentStyle.getPropertyValue('--red-500'),
                    borderColor: documentStyle.getPropertyValue('--red-500'),
                    data: [0],
                    fill: false,
                    tension: 0.4
                }
            ]
        };

        // Fake data for sample types (pie chart) - this will be replaced in the future
        const pieData = {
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
                    ]
                }
            ]
        };

        const options = {
            maintainAspectRatio: false,
            aspectRatio: 0.6,
            plugins: {
                legend: {
                    labels: {
                        color: textColor
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: textColorSecondary
                    },
                    grid: {
                        color: surfaceBorder
                    }
                },
                y: {
                    ticks: {
                        color: textColorSecondary
                    },
                    grid: {
                        color: surfaceBorder
                    }
                }
            }
        };

        setChartData(initialData);
        setChartOptions(options);
        setPieChartData(pieData);
    }, []);

    // Format date for API request
    const formatDateForApi = (date: Date | null, isEndDate: boolean = false): string | undefined => {
        if (!date) return undefined;

        if (timeUnit === 'theo-thang') {
            // For monthly view, set to first day of month for start date
            // or last day of month for end date
            const year = date.getFullYear();
            const month = date.getMonth();

            if (isEndDate) {
                // Last day of the month
                const lastDay = new Date(year, month + 1, 0);
                return `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;
            } else {
                // First day of the month
                return `${year}-${String(month + 1).padStart(2, '0')}-01`;
            }
        } else {
            // For daily view, use the exact date
            return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        }
    };

    // Format date range for display
    const formatDateRangeText = (start: Date | null, end: Date | null): string => {
        if (!start || !end) return '';

        const formatDate = (date: Date): string => {
            return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
        };

        return `Thống kê từ ${formatDate(start)} đến ${formatDate(end)}`;
    };

    // Handle search button click — apply-on-demand: build the applied params from
    // the current filter/date UI state and let the query run. If the params are
    // unchanged from the previous search, the query key won't change, so call
    // refetch() explicitly to re-run a repeat search.
    const handleSearch = async () => {
        if (!startDate || !endDate) {
            showError('Vui lòng chọn khoảng thời gian thống kê', 'Lỗi', { life: 3000 });
            return;
        }

        // Map UI filter values to API parameters
        const groupBy: 'day' | 'month' = timeUnit === 'theo-ngay' ? 'day' : 'month';
        const type: 'request' | 'sample' = filterType === 'theo-chi-dinh' ? 'request' : 'sample';

        // Format dates for API
        const formattedStartDate = formatDateForApi(startDate);
        const formattedEndDate = formatDateForApi(endDate, true);

        const next: AppliedParams = {
            groupBy,
            startDate: formattedStartDate,
            endDate: formattedEndDate,
            type,
            startDateObj: startDate,
            endDateObj: endDate,
            timeUnit
        };

        const unchanged =
            appliedParams &&
            appliedParams.groupBy === next.groupBy &&
            appliedParams.startDate === next.startDate &&
            appliedParams.endDate === next.endDate &&
            appliedParams.type === next.type;

        setAppliedParams(next);
        if (unchanged) {
            refetch();
        }
    };

    // Toast-on-error (React Query v5 has no onError option).
    useEffect(() => {
        if (error) {
            // API-error toast removed — the axios interceptor already shows the backend message.
            console.error('Error fetching statistics:', error);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [error]);

    // Recompute chart + totals + date-range text from the query data, preserving
    // the previous success-toast UX. Uses the snapshot in appliedParams so the
    // output matches exactly what was queried.
    useEffect(() => {
        if (!data || !appliedParams) return;

        const responseData = apiData as any[];

        // Update date range text
        setDateRangeText(formatDateRangeText(appliedParams.startDateObj, appliedParams.endDateObj));

        // Update chart data - this will fill in missing dates with zeros
        updateChartData(responseData, appliedParams.startDateObj, appliedParams.endDateObj, appliedParams.timeUnit);

        // Calculate total from API data (sum of completed and cancelled)
        const total = responseData.reduce((sum: number, item: any) => sum + item.completed + item.cancelled, 0);
        setTotalRequests(total);

        showSuccess('Dữ liệu thống kê đã được tải thành công', 'Thành công', { life: 3000 });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data]);

    // Handle export button click
    const handleExport = (format: string) => {
        // In a real application, this would generate and download a report
        console.log(`Exporting report in ${format} format`);
        // Simulate download delay
        setTimeout(() => {
            showSuccess(`Báo cáo đã được xuất dạng ${format === 'pdf' ? 'PDF' : 'Excel'}`, 'Thành công', { life: 3000 });
        }, 1000);
    };

    // Filter options for the ChatCard component
    const filterOptions = {
        filterType,
        setFilterType,
        filterOptions: [
            { id: 'theo-chi-dinh', label: 'Theo Chỉ Định', value: 'theo-chi-dinh' },
            { id: 'theo-mau-benh-pham', label: 'Theo Mẫu Bệnh Phẩm', value: 'theo-mau-benh-pham' }
        ],
        filterLabel: 'Tiêu chí thống kê:',

        timeUnit,
        setTimeUnit,
        timeOptions: [
            { id: 'theo-ngay', label: 'Theo Ngày', value: 'theo-ngay' },
            { id: 'theo-thang', label: 'Theo Tháng', value: 'theo-thang' }
        ],
        timeUnitLabel: 'Đơn vị thống kê:',

        startDate,
        setStartDate,
        endDate,
        setEndDate,
        dateRangeLabel: 'Thời gian thống kê:',

        onSearch: handleSearch,
        searchButtonLabel: 'Xem Thống Kê'
    };

    return (
        <div className="layout-main" style={{ overflowX: 'hidden' }}>
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />

            <div className="card">
                {/* Header */}
                <ChatHeader
                    title="Thống Kê Yêu Cầu Tiếp Nhận"
                    onExport={handleExport}
                />

                {/* Loading indicator */}
                {loading && (
                    <div className="flex justify-content-center align-items-center my-4">
                        <ProgressSpinner style={{ width: '50px', height: '50px' }} strokeWidth="4" fill="var(--surface-ground)" animationDuration=".5s" />
                        <span className="ml-3 font-medium">Đang tải dữ liệu...</span>
                    </div>
                )}

                {/* Card with filters and chart */}
                <ChatCard
                    title={filterType === 'theo-mau-benh-pham' && timeUnit === 'theo-thang' ? undefined : "Thống kê trạng thái chỉ định xét nghiệm"}
                    totalCount={filterType === 'theo-mau-benh-pham' && timeUnit === 'theo-thang' ? undefined : totalRequests}
                    totalLabel={filterType === 'theo-mau-benh-pham' && timeUnit === 'theo-thang' ? undefined : "Tổng số lượt chỉ định:"}
                    dateRangeText={filterType === 'theo-mau-benh-pham' && timeUnit === 'theo-thang' ? undefined : dateRangeText}
                    chartData={chartData}
                    chartOptions={chartOptions}
                    filterOptions={filterOptions}

                    // Pie chart specific props
                    pieChartTitle="Tỷ lệ các danh mục mẫu xét nghiệm được tiếp nhận"
                    pieChartData={pieChartData}
                    pieChartTotalLabel="Tổng số mẫu bệnh phẩm được tiếp nhận:"
                    pieChartTotalCount={2220}
                    pieChartLastUpdated={dateRangeText || "Chưa có dữ liệu"}
                />
            </div>
        </div>
    );
};

export default RequestReceptionStatisticsPage;
