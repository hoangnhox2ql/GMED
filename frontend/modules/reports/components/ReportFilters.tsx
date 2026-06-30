import React from 'react';
import { RadioButton } from 'primereact/radiobutton';
import { Calendar } from 'primereact/calendar';
import { Button } from 'primereact/button';
import { addLocale } from 'primereact/api';
import { ReportFilterProps } from '../types/report.types';
import {
    FILTER_TYPE_OPTIONS,
    TIME_UNIT_OPTIONS,
    FILTER_LABELS,
    VIETNAMESE_LOCALE
} from '../constants/report.constants';

// Add Vietnamese locale for the calendar
addLocale('vi', VIETNAMESE_LOCALE);

const ReportFilters: React.FC<ReportFilterProps> = ({
    filters,
    onFiltersChange,
    onSearch,
    isLoading,
    showFilterType = false,
    filterOptions = FILTER_TYPE_OPTIONS,
    filterLabel = FILTER_LABELS.FILTER_TYPE,
    timeOptions = TIME_UNIT_OPTIONS,
    timeUnitLabel = FILTER_LABELS.TIME_UNIT,
    dateRangeLabel = FILTER_LABELS.DATE_RANGE,
    searchButtonLabel = FILTER_LABELS.SEARCH_BUTTON
}) => {
    const getDateSettings = () => {
        if (filters.timeUnit === 'theo-ngay') {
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
    };

    const { dateFormat, view, placeholder } = getDateSettings();

    return (
        <div className="card mb-4">
            <h3 className="mb-4">Bộ lọc thống kê</h3>

            {/* Filter Type Section */}
            {showFilterType && filters.filterType !== undefined && (
                <div className="mb-4">
                    <h4 className="mb-3">{filterLabel}</h4>
                    <div className="flex flex-wrap gap-3">
                        {filterOptions.map((option) => (
                            <div key={option.id} className="flex align-items-center">
                                <RadioButton
                                    inputId={option.id}
                                    name="filterType"
                                    value={option.value}
                                    onChange={(e) => onFiltersChange({ filterType: e.value })}
                                    checked={filters.filterType === option.value}
                                />
                                <label htmlFor={option.id} className="ml-2">
                                    {option.label}
                                </label>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Time Unit Section */}
            <div className="mb-4">
                <h4 className="mb-3">{timeUnitLabel}</h4>
                <div className="flex flex-wrap gap-3">
                    {timeOptions.map((option) => (
                        <div key={option.id} className="flex align-items-center">
                            <RadioButton
                                inputId={option.id}
                                name="timeUnit"
                                value={option.value}
                                onChange={(e) => onFiltersChange({ timeUnit: e.value })}
                                checked={filters.timeUnit === option.value}
                            />
                            <label htmlFor={option.id} className="ml-2">
                                {option.label}
                            </label>
                        </div>
                    ))}
                </div>
            </div>

            {/* Date Range Section */}
            <div className="mb-4">
                <h4 className="mb-3">{dateRangeLabel}</h4>
                <div className="grid">
                    <div className="col-12 md:col-6">
                        <label htmlFor="startDate" className="block mb-2">
                            Từ ngày:
                        </label>
                        <Calendar
                            id="startDate"
                            value={filters.dateRange.startDate}
                            onChange={(e) => onFiltersChange({
                                dateRange: {
                                    ...filters.dateRange,
                                    startDate: e.value as Date | null
                                }
                            })}
                            dateFormat={dateFormat}
                            view={view}
                            placeholder={placeholder}
                            locale="vi"
                            className="w-full"
                            showIcon
                            maxDate={filters.dateRange.endDate || undefined}
                        />
                    </div>
                    <div className="col-12 md:col-6">
                        <label htmlFor="endDate" className="block mb-2">
                            Đến ngày:
                        </label>
                        <Calendar
                            id="endDate"
                            value={filters.dateRange.endDate}
                            onChange={(e) => onFiltersChange({
                                dateRange: {
                                    ...filters.dateRange,
                                    endDate: e.value as Date | null
                                }
                            })}
                            dateFormat={dateFormat}
                            view={view}
                            placeholder={placeholder}
                            locale="vi"
                            className="w-full"
                            showIcon
                            minDate={filters.dateRange.startDate || undefined}
                        />
                    </div>
                </div>
            </div>

            {/* Search Button */}
            <div className="flex justify-content-center">
                <Button
                    label={searchButtonLabel}
                    icon="pi pi-search"
                    onClick={onSearch}
                    loading={isLoading}
                    className="px-6 py-3"
                    size="large"
                />
            </div>
        </div>
    );
};

export default ReportFilters; 