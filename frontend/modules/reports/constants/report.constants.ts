import { FilterOption } from '../types/report.types';

// Breadcrumb Constants
export const BREADCRUMB_HOME = {
    icon: 'pi pi-home',
    to: '/'
};

export const REPORT_BREADCRUMB_ITEMS = [{ label: 'Báo cáo thống kê', to: '/report' }];

export const REQUEST_RECEPTION_BREADCRUMB_ITEMS = [...REPORT_BREADCRUMB_ITEMS, { label: 'Thống kê yêu cầu tiếp nhận' }];

export const DEVICE_STATISTICS_BREADCRUMB_ITEMS = [...REPORT_BREADCRUMB_ITEMS, { label: 'Thống kê thiết bị xét nghiệm' }];

export const SERVICE_STATISTICS_BREADCRUMB_ITEMS = [...REPORT_BREADCRUMB_ITEMS, { label: 'Thống kê dịch vụ xét nghiệm' }];

// Page Titles
export const PAGE_TITLES = {
    REPORT_DASHBOARD: 'Báo Cáo Thống Kê',
    REQUEST_RECEPTION_STATS: 'Thống Kê Yêu Cầu Tiếp Nhận',
    DEVICE_STATS: 'Thống Kê Thiết Bị Xét Nghiệm',
    SERVICE_STATS: 'Thống Kê Dịch Vụ Xét Nghiệm'
};

// Filter Options
export const FILTER_TYPE_OPTIONS: FilterOption[] = [
    { id: 'theo-chi-dinh', label: 'Theo Chỉ Định', value: 'theo-chi-dinh' },
    { id: 'theo-mau-benh-pham', label: 'Theo Mẫu Bệnh Phẩm', value: 'theo-mau-benh-pham' }
];

export const TIME_UNIT_OPTIONS: FilterOption[] = [
    { id: 'theo-ngay', label: 'Theo Ngày', value: 'theo-ngay' },
    { id: 'theo-thang', label: 'Theo Tháng', value: 'theo-thang' }
];

// Labels
export const FILTER_LABELS = {
    FILTER_TYPE: 'Tiêu chí thống kê:',
    TIME_UNIT: 'Đơn vị thống kê:',
    DATE_RANGE: 'Thời gian thống kê:',
    SEARCH_BUTTON: 'Xem Thống Kê'
};

// Chart Labels and Legends
export const CHART_LABELS = {
    COMPLETED: 'Hoàn thành thủ tục',
    CANCELLED: 'Không hoàn thành thủ tục',
    DEVICE_USAGE: 'Số lượt sử dụng',
    NO_DATA: 'Chưa có dữ liệu',
    MISSING_DATA: 'Không có dữ liệu trong khoảng thời gian này'
};

// Chart Titles
export const CHART_TITLES = {
    REQUEST_STATUS: 'Thống kê trạng thái chỉ định xét nghiệm',
    SAMPLE_CATEGORIES: 'Tỷ lệ các danh mục mẫu xét nghiệm được tiếp nhận',
    DEVICE_USAGE: 'Thống kê sử dụng thiết bị xét nghiệm',
    SERVICE_RATIO: 'Tỷ lệ sử dụng dịch vụ xét nghiệm'
};

// Total Labels
export const TOTAL_LABELS = {
    TOTAL_REQUESTS: 'Tổng số lượt chỉ định:',
    TOTAL_SAMPLES: 'Tổng số mẫu bệnh phẩm được tiếp nhận:',
    TOTAL_DEVICE_USAGE: 'Tổng số lượt sử dụng thiết bị:',
    TOTAL_SERVICES: 'Tổng số dịch vụ được sử dụng:'
};

// Toast Messages
export const TOAST_MESSAGES = {
    SUCCESS: {
        DATA_LOADED: 'Dữ liệu thống kê đã được tải thành công',
        EXPORT_PDF: 'Báo cáo đã được xuất dạng PDF',
        EXPORT_EXCEL: 'Báo cáo đã được xuất dạng Excel'
    },
    ERROR: {
        DATE_RANGE_REQUIRED: 'Vui lòng chọn khoảng thời gian thống kê',
        LOAD_DATA_FAILED: 'Đã xảy ra lỗi khi tải dữ liệu thống kê',
        EXPORT_FAILED: 'Đã xảy ra lỗi khi xuất báo cáo',
        INVALID_DATE_RANGE: 'Khoảng thời gian không hợp lệ'
    },
    INFO: {
        LOADING_DATA: 'Đang tải dữ liệu...',
        PREPARING_EXPORT: 'Đang chuẩn bị xuất báo cáo...'
    }
};

// Chart Colors
export const CHART_COLORS = {
    PRIMARY: '#0243EC',
    SUCCESS: '#22c55e',
    WARNING: '#f59e0b',
    DANGER: '#ef4444',
    INFO: '#3b82f6',
    GRAY: '#6b7280',
    LIGHT_GRAY: '#e0e0e0',
    HOVER_GRAY: '#d0d0d0'
};

export const PIE_CHART_COLORS = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF', '#4BC0C0', '#FF6384'];

// Date Formats
export const DATE_FORMATS = {
    DAILY: {
        INPUT: 'dd/mm/yy',
        DISPLAY: 'DD/MM/YYYY'
    },
    MONTHLY: {
        INPUT: 'mm/yy',
        DISPLAY: 'MM/YYYY'
    }
};

// Chart Default Configurations
export const DEFAULT_CHART_HEIGHT = '400px';

export const LINE_CHART_DEFAULTS = {
    tension: 0.4,
    fill: false
};

export const BAR_CHART_DEFAULTS = {
    indexAxis: 'x' as const,
    aspectRatio: 1.5
};

export const PIE_CHART_DEFAULTS = {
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

// Vietnamese Calendar Locale
export const VIETNAMESE_LOCALE = {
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
};

// Report Navigation Cards
export const REPORT_NAVIGATION_CARDS = [
    {
        href: '/report/request_reception_statistics',
        icon: 'pi pi-file-o',
        title: 'Thống kê yêu cầu tiếp nhận',
        description: 'Xem thống kê về các yêu cầu tiếp nhận xét nghiệm theo chỉ định hoặc mẫu bệnh phẩm.'
    },
    {
        href: '/report/testing_service_statistics',
        icon: 'pi pi-cog',
        title: 'Thống kê dịch vụ xét nghiệm',
        description: 'Xem thống kê về việc sử dụng các dịch vụ xét nghiệm theo loại dịch vụ hoặc nhóm dịch vụ.'
    },
    {
        href: '/report/testing_device_statistics',
        icon: 'pi pi-desktop',
        title: 'Thống kê thiết bị xét nghiệm',
        description: 'Xem thống kê về việc sử dụng các thiết bị xét nghiệm theo loại thiết bị hoặc nhóm thiết bị.'
    }
];

// API Endpoints
export const API_ENDPOINTS = {
    TEST_REQUEST_STATS: '/test-request/stats',
    DEVICE_USAGE_STATS: '/sample/device-usage-stats',
    SERVICE_STATS: '/test-services/ratio'
};

// Export Formats
export const EXPORT_FORMATS = [
    { label: 'PDF', value: 'pdf', icon: 'pi pi-file-pdf' },
    { label: 'Excel', value: 'excel', icon: 'pi pi-file-excel' }
];

// Default Values
export const DEFAULT_FILTER_VALUES = {
    FILTER_TYPE: 'theo-chi-dinh' as const,
    TIME_UNIT: 'theo-thang' as const,
    START_DATE: null,
    END_DATE: null
};
