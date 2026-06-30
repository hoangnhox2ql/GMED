import { TimeUnit, ChartData, ChartOptions, ChartDataset } from '../types/report.types';
import { CHART_COLORS, PIE_CHART_COLORS, CHART_LABELS, LINE_CHART_DEFAULTS, BAR_CHART_DEFAULTS, PIE_CHART_DEFAULTS } from '../constants/report.constants';

/**
 * Format date for API request
 */
export function formatDateForApi(date: Date | null, timeUnit: TimeUnit, isEndDate: boolean = false): string | undefined {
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
}

/**
 * Format date range for display
 */
export function formatDateRangeText(start: Date | null, end: Date | null, timeUnit: TimeUnit): string {
    if (!start || !end) return '';

    const formatDate = (date: Date): string => {
        if (timeUnit === 'theo-thang') {
            return `${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
        } else {
            return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
        }
    };

    return `Thống kê từ ${formatDate(start)} đến ${formatDate(end)}`;
}

/**
 * Get date settings based on time unit
 */
export function getDateSettings(timeUnit: TimeUnit) {
    if (timeUnit === 'theo-ngay') {
        return {
            dateFormat: 'dd/mm/yy',
            view: 'date' as const,
            placeholder: 'DD/MM/YYYY'
        };
    } else {
        return {
            dateFormat: 'mm/yy',
            view: 'month' as const,
            placeholder: 'MM/YYYY'
        };
    }
}

/**
 * Generate complete date range with missing dates filled with zeros
 */
export function generateCompleteDataRange(apiData: any[], startDate: Date, endDate: Date, timeUnit: TimeUnit, dataKeys: string[] = ['completed', 'cancelled']): any[] {
    const completeData = [];
    const dataMap = new Map();

    // Create map from API data
    apiData.forEach((item) => {
        dataMap.set(item.date, item);
    });

    const currentDate = new Date(startDate.getTime());

    if (timeUnit === 'theo-thang') {
        // Set to first day of the month for start date
        currentDate.setDate(1);

        // Loop through each month
        while (currentDate <= endDate) {
            const year = currentDate.getFullYear();
            const month = currentDate.getMonth() + 1;
            const monthKey = `${year}-${String(month).padStart(2, '0')}-01`;

            // Find all data points for this month and sum them
            const monthlyData: any = { date: monthKey };

            dataKeys.forEach((key) => {
                monthlyData[key] = 0;
            });

            apiData.forEach((item) => {
                const itemDate = new Date(item.date);
                if (itemDate.getFullYear() === year && itemDate.getMonth() === month - 1) {
                    dataKeys.forEach((key) => {
                        monthlyData[key] += item[key] || 0;
                    });
                }
            });

            completeData.push(monthlyData);

            // Move to the next month
            currentDate.setMonth(currentDate.getMonth() + 1);
        }
    } else {
        // Daily mode - include every day
        while (currentDate <= endDate) {
            const dateString = formatDateString(currentDate);
            const existingData = dataMap.get(dateString);

            const dayData: any = { date: dateString };

            if (existingData) {
                dataKeys.forEach((key) => {
                    dayData[key] = existingData[key] || 0;
                });
            } else {
                dataKeys.forEach((key) => {
                    dayData[key] = 0;
                });
            }

            completeData.push(dayData);

            // Move to the next day
            currentDate.setDate(currentDate.getDate() + 1);
        }
    }

    // Sort data by date
    return completeData.sort((a, b) => {
        return new Date(a.date).getTime() - new Date(b.date).getTime();
    });
}

/**
 * Format date as YYYY-MM-DD
 */
export function formatDateString(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Get CSS variables for chart styling
 */
export function getChartThemeColors() {
    const documentStyle = getComputedStyle(document.documentElement);
    return {
        textColor: documentStyle.getPropertyValue('--text-color'),
        textColorSecondary: documentStyle.getPropertyValue('--text-color-secondary'),
        surfaceBorder: documentStyle.getPropertyValue('--surface-border'),
        primaryColor: documentStyle.getPropertyValue('--primary-color') || CHART_COLORS.PRIMARY,
        successColor: documentStyle.getPropertyValue('--green-500') || CHART_COLORS.SUCCESS,
        dangerColor: documentStyle.getPropertyValue('--red-500') || CHART_COLORS.DANGER
    };
}

/**
 * Create line chart data structure
 */
export function createLineChartData(data: any[], labels: string[], datasets: { key: string; label: string; color?: string }[]): ChartData {
    const colors = getChartThemeColors();

    return {
        labels,
        datasets: datasets.map((dataset, index) => ({
            label: dataset.label,
            backgroundColor: dataset.color || (index === 0 ? colors.primaryColor : colors.dangerColor),
            borderColor: dataset.color || (index === 0 ? colors.primaryColor : colors.dangerColor),
            data: data.map((item) => item[dataset.key] || 0),
            ...LINE_CHART_DEFAULTS
        }))
    };
}

/**
 * Create bar chart data structure
 */
export function createBarChartData(data: any[], labelKey: string, valueKey: string, label: string = CHART_LABELS.DEVICE_USAGE): ChartData {
    const colors = PIE_CHART_COLORS.slice(0, data.length);

    return {
        labels: data.map((item) => item[labelKey]),
        datasets: [
            {
                label,
                backgroundColor: colors,
                data: data.map((item) => item[valueKey] || 0)
            }
        ]
    };
}

/**
 * Create pie chart data structure
 */
export function createPieChartData(data: any[], labelKey: string, valueKey: string): ChartData {
    const colors = PIE_CHART_COLORS.slice(0, data.length);

    return {
        labels: data.map((item) => item[labelKey]),
        datasets: [
            {
                label: 'Data',
                data: data.map((item) => item[valueKey] || 0),
                backgroundColor: colors
            }
        ]
    };
}

/**
 * Create chart options for line charts
 */
export function createLineChartOptions(): ChartOptions {
    const colors = getChartThemeColors();

    return {
        maintainAspectRatio: false,
        aspectRatio: 0.6,
        plugins: {
            legend: {
                labels: {
                    color: colors.textColor
                }
            }
        },
        scales: {
            x: {
                ticks: {
                    color: colors.textColorSecondary
                },
                grid: {
                    color: colors.surfaceBorder
                }
            },
            y: {
                ticks: {
                    color: colors.textColorSecondary
                },
                grid: {
                    color: colors.surfaceBorder
                }
            }
        }
    };
}

/**
 * Create chart options for bar charts
 */
export function createBarChartOptions(): ChartOptions {
    const colors = getChartThemeColors();

    return {
        ...BAR_CHART_DEFAULTS,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false,
                labels: {
                    color: colors.textColor
                }
            }
        },
        scales: {
            x: {
                ticks: {
                    color: colors.textColorSecondary,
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
                    color: colors.textColorSecondary
                },
                grid: {
                    color: colors.surfaceBorder
                }
            }
        }
    };
}

/**
 * Create chart options for pie charts
 */
export function createPieChartOptions(): ChartOptions {
    const colors = getChartThemeColors();

    return {
        ...PIE_CHART_DEFAULTS,
        plugins: {
            legend: {
                labels: {
                    color: colors.textColor,
                    usePointStyle: true,
                    font: {
                        size: 12
                    },
                    boxWidth: 10,
                    padding: 15
                },
                position: 'right',
                align: 'start'
            }
        }
    };
}

/**
 * Create empty chart data with message
 */
export function createEmptyChartData(message: string = CHART_LABELS.NO_DATA): ChartData {
    return {
        labels: [message],
        datasets: [
            {
                label: '',
                backgroundColor: [CHART_COLORS.LIGHT_GRAY],
                data: [0]
            }
        ]
    };
}

/**
 * Create empty chart options with custom tooltip
 */
export function createEmptyChartOptions(chartType: 'line' | 'bar' | 'pie', message: string = 'Vui lòng chọn khoảng thời gian và nhấn "Xem Thống Kê"'): ChartOptions {
    const colors = getChartThemeColors();

    const baseOptions = {
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: chartType === 'pie',
                labels: {
                    color: colors.textColor
                }
            },
            tooltip: {
                callbacks: {
                    label: () => message
                }
            }
        }
    };

    if (chartType === 'pie') {
        return {
            ...baseOptions,
            ...PIE_CHART_DEFAULTS
        };
    } else if (chartType === 'bar') {
        return {
            ...baseOptions,
            ...BAR_CHART_DEFAULTS,
            scales: {
                x: {
                    ticks: {
                        color: colors.textColorSecondary
                    },
                    grid: {
                        display: false
                    }
                },
                y: {
                    ticks: {
                        color: colors.textColorSecondary
                    },
                    grid: {
                        color: colors.surfaceBorder
                    },
                    min: 0,
                    max: 10
                }
            }
        };
    } else {
        return {
            ...baseOptions,
            aspectRatio: 0.6,
            scales: {
                x: {
                    ticks: {
                        color: colors.textColorSecondary
                    },
                    grid: {
                        color: colors.surfaceBorder
                    }
                },
                y: {
                    ticks: {
                        color: colors.textColorSecondary
                    },
                    grid: {
                        color: colors.surfaceBorder
                    }
                }
            }
        };
    }
}

/**
 * Calculate total from data array
 */
export function calculateTotal(data: any[], keys: string[]): number {
    return data.reduce((sum, item) => {
        return sum + keys.reduce((keySum, key) => keySum + (item[key] || 0), 0);
    }, 0);
}

/**
 * Validate date range
 */
export function isValidDateRange(startDate: Date | null, endDate: Date | null): boolean {
    if (!startDate || !endDate) return false;
    return startDate <= endDate;
}

/**
 * Convert API filter type to API parameter
 */
export function mapFilterTypeToApiParam(filterType: string): 'request' | 'sample' {
    return filterType === 'theo-chi-dinh' ? 'request' : 'sample';
}

/**
 * Convert time unit to API parameter
 */
export function mapTimeUnitToApiParam(timeUnit: TimeUnit): 'day' | 'month' {
    return timeUnit === 'theo-ngay' ? 'day' : 'month';
}
