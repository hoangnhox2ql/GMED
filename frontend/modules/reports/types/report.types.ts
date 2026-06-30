export type TimeUnit = 'theo-ngay' | 'theo-thang';
export type FilterType = 'theo-chi-dinh' | 'theo-mau-benh-pham';
export type ExportFormat = 'pdf' | 'excel';

export interface DateRange {
    startDate: Date | null;
    endDate: Date | null;
}

export interface FilterOption {
    id: string;
    label: string;
    value: string;
}

export interface ReportFilters {
    filterType?: FilterType;
    timeUnit: TimeUnit;
    dateRange: DateRange;
}

export interface ChartDataset {
    label: string;
    backgroundColor: string | string[];
    borderColor?: string;
    data: number[];
    fill?: boolean;
    tension?: number;
}

export interface ChartData {
    labels: string[];
    datasets: ChartDataset[];
}

export interface ChartOptions {
    maintainAspectRatio: boolean;
    aspectRatio?: number;
    indexAxis?: string;
    plugins: {
        legend: {
            labels: {
                color: string;
                usePointStyle?: boolean;
                font?: {
                    size: number;
                };
                boxWidth?: number;
                padding?: number;
            };
            display?: boolean;
            position?: string;
            align?: string;
        };
        tooltip?: {
            callbacks?: {
                label?: (context: any) => string;
            };
        };
    };
    scales?: {
        x?: {
            ticks: {
                color: string;
                font?: {
                    size: number;
                };
            };
            grid: {
                color?: string;
                display?: boolean;
            };
        };
        y?: {
            ticks: {
                color: string;
            };
            grid: {
                color: string;
            };
            min?: number;
            max?: number;
        };
    };
    cutout?: string;
    responsive?: boolean;
    layout?: {
        padding: {
            left: number;
            right: number;
            top: number;
            bottom: number;
        };
    };
}

// Test Request Statistics Types
export interface TestRequestStatsData {
    date: string;
    completed: number;
    cancelled: number;
}

export interface TestRequestStatsFilters extends ReportFilters {
    filterType: FilterType;
}

export interface TestRequestStatsApiParams {
    groupBy: 'day' | 'month';
    startDate?: string;
    endDate?: string;
    type: 'request' | 'sample';
}

// Device Usage Statistics Types
export interface DeviceUsageStatsData {
    device_name: string;
    usage_count: number;
    device_code?: string;
    last_used?: string;
}

export interface DeviceUsageStatsFilters extends ReportFilters {
    // No additional filter type for device stats
}

export interface DeviceUsageStatsApiParams {
    groupBy: 'day' | 'month';
    startDate?: string;
    endDate?: string;
}

// Service Statistics Types
export interface ServiceStatsData {
    service_name: string;
    count: number;
    percentage: number;
}

export interface ServiceStatsFilters extends ReportFilters {
    // No additional filter type for service stats
}

export interface ServiceStatsApiParams {
    groupBy: 'day' | 'month';
    startDate?: string;
    endDate?: string;
}

// Toast Types
export interface ToastMessage {
    severity: 'success' | 'info' | 'warn' | 'error';
    summary: string;
    detail: string;
    life?: number;
}

// Report Filter Component Props
export interface ReportFilterProps {
    filters: ReportFilters;
    onFiltersChange: (filters: Partial<ReportFilters>) => void;
    onSearch: () => void;
    isLoading: boolean;
    showFilterType?: boolean;
    filterOptions?: FilterOption[];
    filterLabel?: string;
    timeOptions?: FilterOption[];
    timeUnitLabel?: string;
    dateRangeLabel?: string;
    searchButtonLabel?: string;
}

// Chart Component Props
export interface ChartComponentProps {
    title?: string;
    data: ChartData | null;
    options: ChartOptions | null;
    type: 'line' | 'bar' | 'pie' | 'doughnut';
    height?: string;
    totalCount?: number;
    totalLabel?: string;
    dateRangeText?: string;
}

// Report Header Component Props
export interface ReportHeaderProps {
    title: string;
    onExport: (format: ExportFormat) => void;
    showExport?: boolean;
}

// Hook Return Types
export interface UseReportFiltersReturn {
    filters: ReportFilters;
    updateFilters: (newFilters: Partial<ReportFilters>) => void;
    resetFilters: () => void;
    isValidDateRange: boolean;
    formatDateForApi: (date: Date | null, isEndDate?: boolean) => string | undefined;
    formatDateRangeText: (start: Date | null, end: Date | null) => string;
    getDateSettings: () => {
        dateFormat: string;
        view: string;
        placeholder: string;
    };
}

export interface UseChartDataReturn {
    chartData: ChartData | null;
    chartOptions: ChartOptions | null;
    updateChartData: (data: any[], chartType?: 'line' | 'bar' | 'pie') => void;
    initializeEmptyChart: (chartType: 'line' | 'bar' | 'pie', message?: string) => void;
}

export interface UseToastReturn {
    showSuccess: (message: string) => void;
    showError: (message: string) => void;
    showInfo: (message: string) => void;
    showWarn: (message: string) => void;
}

export interface UseReportDataReturn<T> {
    data: T[];
    isLoading: boolean;
    totalCount: number;
    dateRangeText: string;
    fetchData: (params: any) => Promise<void>;
    exportData: (format: ExportFormat) => void;
}
