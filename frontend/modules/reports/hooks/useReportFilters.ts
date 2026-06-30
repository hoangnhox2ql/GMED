import { useState, useEffect } from 'react';
import { ReportFilters, UseReportFiltersReturn, TimeUnit, FilterType } from '../types/report.types';
import { DEFAULT_FILTER_VALUES } from '../constants/report.constants';
import { formatDateForApi, formatDateRangeText, getDateSettings, isValidDateRange } from '../utils/report.utils';

export const useReportFilters = (includeFilterType: boolean = false, initialTimeUnit: TimeUnit = DEFAULT_FILTER_VALUES.TIME_UNIT): UseReportFiltersReturn => {
    const [filters, setFilters] = useState<ReportFilters>({
        ...(includeFilterType && { filterType: DEFAULT_FILTER_VALUES.FILTER_TYPE }),
        timeUnit: initialTimeUnit,
        dateRange: {
            startDate: DEFAULT_FILTER_VALUES.START_DATE,
            endDate: DEFAULT_FILTER_VALUES.END_DATE
        }
    });

    const [prevTimeUnit, setPrevTimeUnit] = useState(initialTimeUnit);

    // Reset dates when time unit changes
    useEffect(() => {
        if (prevTimeUnit !== filters.timeUnit) {
            setFilters((prev) => ({
                ...prev,
                dateRange: {
                    startDate: null,
                    endDate: null
                }
            }));
            setPrevTimeUnit(filters.timeUnit);
        }
    }, [filters.timeUnit, prevTimeUnit]);

    const updateFilters = (newFilters: Partial<ReportFilters>) => {
        setFilters((prev) => ({
            ...prev,
            ...newFilters,
            ...(newFilters.dateRange && {
                dateRange: {
                    ...prev.dateRange,
                    ...newFilters.dateRange
                }
            })
        }));
    };

    const resetFilters = () => {
        setFilters({
            ...(includeFilterType && { filterType: DEFAULT_FILTER_VALUES.FILTER_TYPE }),
            timeUnit: initialTimeUnit,
            dateRange: {
                startDate: DEFAULT_FILTER_VALUES.START_DATE,
                endDate: DEFAULT_FILTER_VALUES.END_DATE
            }
        });
    };

    const isValidRange = isValidDateRange(filters.dateRange.startDate, filters.dateRange.endDate);

    return {
        filters,
        updateFilters,
        resetFilters,
        isValidDateRange: isValidRange,
        formatDateForApi: (date: Date | null, isEndDate?: boolean) => formatDateForApi(date, filters.timeUnit, isEndDate),
        formatDateRangeText: (start: Date | null, end: Date | null) => formatDateRangeText(start, end, filters.timeUnit),
        getDateSettings: () => getDateSettings(filters.timeUnit)
    };
};
