'use client';

import React, { useState, useEffect } from 'react';
import { BreadCrumb } from 'primereact/breadcrumb';
import { RadioButton } from 'primereact/radiobutton';
import { Calendar } from 'primereact/calendar';
import { Button } from 'primereact/button';
import { Chart } from 'primereact/chart';
import { ProgressSpinner } from 'primereact/progressspinner';
import ChatHeader from '@/layout/components/reportComponent/ChatHeader';
import { addLocale } from 'primereact/api';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { GetDeviceUsageStats } from '@/modules/device-management/services/DeviceService';
import { DeviceUsageStats } from '@/modules/device-management/types/device.types';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';

// Applied (apply-on-demand) query params, set only when the user clicks
// "Xem Thống Kê". Snapshots the date/time-unit state at search time.
type AppliedParams = {
    groupBy: string;
    startDate?: string;
    endDate?: string;
    startDateObj: Date;
    endDateObj: Date;
    timeUnit: string;
};

// Add Vietnamese locale for the calendar
addLocale('vi', {
    firstDayOfWeek: 1,
    dayNames: ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'],
    dayNamesShort: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
    dayNamesMin: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
    monthNames: ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'],
    monthNamesShort: ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'],
    today: 'Hôm nay',
    clear: 'Xóa',
    dateFormat: 'dd/mm/yy',
    weekHeader: 'Tuần'
});

const TestingDeviceStatisticsPage = () => {
    // Breadcrumb setup
    const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
    const breadcrumbItems = [
        { label: 'Báo cáo thống kê', to: '/report' },
        { label: 'Thống kê thiết bị xét nghiệm' }
    ];

    // State for filter options (only time unit and date range)
    const [timeUnit, setTimeUnit] = useState('theo-thang');
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [prevTimeUnit, setPrevTimeUnit] = useState(timeUnit);

    // State for API data
    const [appliedParams, setAppliedParams] = useState<AppliedParams | null>(null);
    const [totalUsage, setTotalUsage] = useState(0);
    const [dateRangeText, setDateRangeText] = useState<string>('');

    // Apply-on-demand stats query (TanStack Query).
    const { data, isLoading, isFetching, refetch, error } = useQuery({
        queryKey: queryKeys.reports.stats('device-usage', appliedParams),
        queryFn: () =>
            GetDeviceUsageStats({
                groupBy: appliedParams!.groupBy,
                startDate: appliedParams!.startDate,
                endDate: appliedParams!.endDate
            }),
        enabled: !!appliedParams,
        placeholderData: (prev) => prev
    });

    const apiData = data?.data ?? [];
    const loading = isLoading || isFetching;

    // Bar chart data for device statistics
    const [barChartData, setBarChartData] = useState<any>(null);
    const [barChartOptions, setBarChartOptions] = useState<any>(null);

    // Initialize empty chart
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
                    label: 'Số lượt sử dụng',
                    backgroundColor: ['#e0e0e0'],
                    data: [0]
                }
            ]
        };

        const options = {
            indexAxis: 'x',
            maintainAspectRatio: false,
            aspectRatio: 1.5,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: (context: any) => {
                            return 'Vui lòng chọn khoảng thời gian và nhấn "Xem Thống Kê"';
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: textColorSecondary,
                        font: {
                            size: 11
                        }
                    },
                    grid: {
                        display: false
                    }
                },
                y: {
                    ticks: {
                        color: textColorSecondary
                    },
                    grid: {
                        color: surfaceBorder
                    },
                    min: 0,
                    max: 10
                }
            }
        };

        setBarChartData(initialData);
        setBarChartOptions(options);
    }, []);

    // Get date format and view based on time unit
    const getDateSettings = () => {
        if (timeUnit === 'theo-ngay') {
            return {
                dateFormat: 'dd/mm/yy',
                view: 'date',
                placeholder: 'DD/MM/YYYY'
            };
        } else {
            return {
                dateFormat: 'mm/yy',
                view: 'month',
                placeholder: 'MM/YYYY'
            };
        }
    };

    const { dateFormat, view, placeholder } = getDateSettings();

    // Reset dates when time unit changes
    useEffect(() => {
        if (prevTimeUnit !== timeUnit) {
            setStartDate(null);
            setEndDate(null);
            setPrevTimeUnit(timeUnit);
        }
    }, [timeUnit, prevTimeUnit]);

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
    const formatDateRangeText = (start: Date | null, end: Date | null, timeUnitArg: string = timeUnit): string => {
        if (!start || !end) return '';

        const formatDate = (date: Date): string => {
            if (timeUnitArg === 'theo-thang') {
                return `${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
            } else {
                return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
            }
        };

        return `Thống kê từ ${formatDate(start)} đến ${formatDate(end)}`;
    };

    // Update chart data based on API response
    const updateChartData = (data: any[]) => {
        if (!data || data.length === 0) {
            // Handle empty data
            const documentStyle = getComputedStyle(document.documentElement);
            const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary');
            const surfaceBorder = documentStyle.getPropertyValue('--surface-border');

            const emptyData = {
                labels: ['Không có dữ liệu trong khoảng thời gian này'],
                datasets: [
                    {
                        label: 'Số lượt sử dụng',
                        backgroundColor: ['#e0e0e0'],
                        data: [0]
                    }
                ]
            };

            const options = {
                indexAxis: 'x',
                maintainAspectRatio: false,
                aspectRatio: 1.5,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: (context: any) => {
                                return 'Không có dữ liệu';
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: {
                            color: textColorSecondary,
                            font: {
                                size: 11
                            }
                        },
                        grid: {
                            display: false
                        }
                    },
                    y: {
                        ticks: {
                            color: textColorSecondary
                        },
                        grid: {
                            color: surfaceBorder
                        },
                        min: 0,
                        max: 10
                    }
                }
            };

            setBarChartData(emptyData);
            setBarChartOptions(options);
            return;
        }

        const documentStyle = getComputedStyle(document.documentElement);
        const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary');
        const surfaceBorder = documentStyle.getPropertyValue('--surface-border');

        // Sort data by count in descending order
        const sortedData = [...data].sort((a, b) => b.count - a.count);

        // Extract device names and counts
        const labels = sortedData.map(device => device.device_name);
        const counts = sortedData.map(device => device.count);

        // Generate colors for each device
        const colors = [
            '#8B0000', // dark red
            '#FF6B00', // orange
            '#FFCC00', // yellow
            '#00CC66', // green
            '#006666', // teal
            '#003366', // dark blue
            '#CC99FF'  // light purple
        ];

        // If we have more devices than colors, repeat the colors
        const backgroundColor = sortedData.map((_, index) => colors[index % colors.length]);

        // Calculate max Y value for better chart scaling
        const maxCount = Math.max(...counts);
        const yMax = Math.ceil(maxCount * 1.2); // Add 20% padding

        const chartData = {
            labels,
            datasets: [
                {
                    label: 'Số lượt sử dụng',
                    backgroundColor,
                    data: counts
                }
            ]
        };

        const options = {
            indexAxis: 'x',
            maintainAspectRatio: false,
            aspectRatio: 1.5,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: (context: any) => {
                            return `Số lượt sử dụng: ${context.raw}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: textColorSecondary,
                        font: {
                            size: 11
                        }
                    },
                    grid: {
                        display: false
                    }
                },
                y: {
                    ticks: {
                        color: textColorSecondary
                    },
                    grid: {
                        color: surfaceBorder
                    },
                    min: 0,
                    max: yMax
                }
            }
        };

        setBarChartData(chartData);
        setBarChartOptions(options);
    };

    // Handle search button click — apply-on-demand. Builds the applied params
    // from the current UI state; refetch() explicitly when the params are
    // unchanged so a repeat search still re-runs.
    const handleSearch = async () => {
        if (!startDate || !endDate) {
            showError('Vui lòng chọn khoảng thời gian thống kê', 'Lỗi', { life: 3000 });
            return;
        }

        const formattedStartDate = formatDateForApi(startDate);
        const formattedEndDate = formatDateForApi(endDate, true);

        const next: AppliedParams = {
            groupBy: timeUnit === 'theo-thang' ? 'month' : 'day',
            startDate: formattedStartDate,
            endDate: formattedEndDate,
            startDateObj: startDate,
            endDateObj: endDate,
            timeUnit
        };

        const unchanged =
            appliedParams &&
            appliedParams.groupBy === next.groupBy &&
            appliedParams.startDate === next.startDate &&
            appliedParams.endDate === next.endDate;

        setAppliedParams(next);
        if (unchanged) {
            refetch();
        }
    };

    // Toast-on-error (React Query v5 has no onError option).
    useEffect(() => {
        if (error) {
            console.error('Error fetching device usage stats:', error);
            // API-error toast removed: the axios interceptor auto-shows the backend message.
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [error]);

    // Recompute chart + totals + date-range text from the query data, preserving
    // the previous success-toast UX. Mirrors the original guard: total/chart/
    // success only when the response reports success with data; date-range text
    // updates whenever a response arrives.
    useEffect(() => {
        if (!data || !appliedParams) return;

        if (data.success && data.data) {
            // Calculate total usage
            const total = (data.data as DeviceUsageStats[]).reduce((sum: number, device: DeviceUsageStats) => sum + device.count, 0);
            setTotalUsage(total);

            // Update chart data
            updateChartData(data.data);

            showSuccess('Dữ liệu thống kê đã được tải thành công', 'Thành công', { life: 3000 });
        }

        setDateRangeText(formatDateRangeText(appliedParams.startDateObj, appliedParams.endDateObj, appliedParams.timeUnit));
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

    return (
        <div className="layout-main" style={{ overflowX: 'hidden' }}>
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />

            <div className="card mb-4">
                {/* Header */}
                <ChatHeader
                    title="Thống Kê Thiết Bị Xét Nghiệm"
                    onExport={handleExport}
                />

                {/* Loading indicator */}
                {loading && (
                    <div className="flex justify-content-center align-items-center my-4">
                        <ProgressSpinner style={{ width: '50px', height: '50px' }} strokeWidth="4" fill="var(--surface-ground)" animationDuration=".5s" />
                        <span className="ml-3 font-medium">Đang tải dữ liệu...</span>
                    </div>
                )}

                {/* Custom Filter (without filter type) */}
                <div className="card mb-4">
                    <div className="grid">
                        <div className="col-12">
                            {/* Time unit */}
                            <div className="mb-4 flex align-items-center flex-wrap">
                                <div className="text-900 font-medium mr-3" style={{ minWidth: '120px' }}>Đơn vị thống kê:</div>
                                <div className="flex flex-wrap gap-3">
                                    <div className="flex align-items-center mr-4">
                                        <RadioButton
                                            inputId="theo-ngay"
                                            name="time-unit"
                                            value="theo-ngay"
                                            onChange={(e) => setTimeUnit(e.value)}
                                            checked={timeUnit === 'theo-ngay'}
                                        />
                                        <label htmlFor="theo-ngay" className="ml-2 text-900">Theo Ngày</label>
                                    </div>
                                    <div className="flex align-items-center mr-4">
                                        <RadioButton
                                            inputId="theo-thang"
                                            name="time-unit"
                                            value="theo-thang"
                                            onChange={(e) => setTimeUnit(e.value)}
                                            checked={timeUnit === 'theo-thang'}
                                        />
                                        <label htmlFor="theo-thang" className="ml-2 text-900">Theo Tháng</label>
                                    </div>
                                </div>
                            </div>

                            {/* Date range with search button */}
                            <div className="mb-4 flex align-items-center justify-content-between flex-wrap">
                                <div className="flex align-items-center flex-wrap">
                                    <div className="text-900 font-medium mr-3" style={{ minWidth: '120px' }}>Thời gian thống kê:</div>
                                    <div style={{ maxWidth: '600px' }}>
                                        <div className="p-inputgroup flex gap-2 flex-wrap md:flex-nowrap" >
                                            <div className="mb-2 md:mb-0">
                                                <Calendar
                                                    value={startDate}
                                                    onChange={(e) => setStartDate(e.value as Date)}
                                                    dateFormat={dateFormat}
                                                    view={view as any}
                                                    placeholder={placeholder}
                                                    showIcon
                                                    locale="vi"
                                                    style={{ width: timeUnit === 'theo-ngay' ? '180px' : '150px' }}
                                                    inputStyle={{ width: timeUnit === 'theo-ngay' ? '130px' : '100px' }}
                                                    maxDate={endDate || undefined}
                                                    showButtonBar
                                                    panelClassName="date-picker-panel p-datepicker-panel"
                                                />
                                            </div>
                                            <span className="p-inputgroup-addon align-self-center mb-2 md:mb-0">→</span>
                                            <div>
                                                <Calendar
                                                    value={endDate}
                                                    onChange={(e) => setEndDate(e.value as Date)}
                                                    dateFormat={dateFormat}
                                                    view={view as any}
                                                    placeholder={placeholder}
                                                    showIcon
                                                    locale="vi"
                                                    style={{ width: timeUnit === 'theo-ngay' ? '180px' : '150px' }}
                                                    inputStyle={{ width: timeUnit === 'theo-ngay' ? '130px' : '100px' }}
                                                    minDate={startDate || undefined}
                                                    showButtonBar
                                                    panelClassName="date-picker-panel p-datepicker-panel"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                {/* Search button on the right */}
                                <Button
                                    label="Xem Thống Kê"
                                    icon="pi pi-search"
                                    onClick={handleSearch}
                                    className="p-button-primary ml-auto mt-2 md:mt-0"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Results section with bar chart */}
                <div className="card">
                    <div className="mb-4">
                        <h2 className="text-900 font-bold text-xl md:text-3xl mb-2 text-center">
                            Tần Suất Sử Dụng Thiết Bị Xét Nghiệm
                        </h2>
                        <div className="flex justify-content-between flex-wrap">
                            <div>
                                <div className="text-md font-bold mb-2">
                                    Tổng Số Lượt Xét Nghiệm
                                </div>
                                <div className="text-4xl font-bold text-primary mb-2" style={{ lineHeight: '1.2' }}>
                                    {totalUsage.toLocaleString()}
                                </div>
                                <div className="text-sm font-medium" style={{ color: '#e53935' }}>
                                    {dateRangeText || "Chưa có dữ liệu"}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div style={{ height: '400px', position: 'relative' }}>
                        {barChartData && barChartOptions && (
                            <Chart
                                type="bar"
                                data={barChartData}
                                options={barChartOptions}
                                style={{ height: '100%' }}
                            />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TestingDeviceStatisticsPage;
