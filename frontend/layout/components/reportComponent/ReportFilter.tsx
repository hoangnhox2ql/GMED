'use client';

import React, { useEffect, useState } from 'react';
import { RadioButton } from 'primereact/radiobutton';
import { Calendar } from 'primereact/calendar';
import { Button } from 'primereact/button';
import { addLocale } from 'primereact/api';

export interface FilterOption {
    id: string;
    label: string;
    value: string;
}

export interface ReportFilterProps {
    // Filter criteria options
    filterType: string;
    setFilterType: (value: string) => void;
    filterOptions: FilterOption[];
    filterLabel?: string;

    // Time unit options
    timeUnit: string;
    setTimeUnit: (value: string) => void;
    timeOptions: FilterOption[];
    timeUnitLabel?: string;

    // Date range
    startDate: Date | null;
    setStartDate: (date: Date | null) => void;
    endDate: Date | null;
    setEndDate: (date: Date | null) => void;
    dateRangeLabel?: string;

    // Search action
    onSearch: () => void;
    searchButtonLabel?: string;

    // Optional custom styling
    className?: string;
    style?: React.CSSProperties;
}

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

const ReportFilter: React.FC<ReportFilterProps> = ({
    filterType,
    setFilterType,
    filterOptions,
    filterLabel = 'Tiêu chí thống kê:',

    timeUnit,
    setTimeUnit,
    timeOptions,
    timeUnitLabel = 'Đơn vị thống kê:',

    startDate,
    setStartDate,
    endDate,
    setEndDate,
    dateRangeLabel = 'Thời gian thống kê:',

    onSearch,
    searchButtonLabel = 'Xem Thống Kê',

    className = '',
    style = {}
}) => {
    // State to track if the time unit has changed
    const [prevTimeUnit, setPrevTimeUnit] = useState(timeUnit);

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
    }, [timeUnit, prevTimeUnit, setStartDate, setEndDate]);

    return (
        <div className={`card mb-4 ${className}`} style={style}>
            <div className="grid">
                <div className="col-12">
                    {/* Filter type */}
                    <div className="mb-4 flex align-items-center flex-wrap">
                        <div className="text-900 font-medium mr-3" style={{ minWidth: '120px' }}>{filterLabel}</div>
                        <div className="flex flex-wrap gap-3">
                            {filterOptions.map((option) => (
                                <div key={option.id} className="flex align-items-center mr-4">
                                    <RadioButton
                                        inputId={option.id}
                                        name="filter-type"
                                        value={option.value}
                                        onChange={(e) => setFilterType(e.value)}
                                        checked={filterType === option.value}
                                    />
                                    <label htmlFor={option.id} className="ml-2 text-900">{option.label}</label>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Time unit */}
                    <div className="mb-4 flex align-items-center flex-wrap">
                        <div className="text-900 font-medium mr-3" style={{ minWidth: '120px' }}>{timeUnitLabel}</div>
                        <div className="flex flex-wrap gap-3">
                            {timeOptions.map((option) => (
                                <div key={option.id} className="flex align-items-center mr-4">
                                    <RadioButton
                                        inputId={option.id}
                                        name="time-unit"
                                        value={option.value}
                                        onChange={(e) => setTimeUnit(e.value)}
                                        checked={timeUnit === option.value}
                                    />
                                    <label htmlFor={option.id} className="ml-2 text-900">{option.label}</label>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Date range with search button */}
                    <div className="mb-4 flex align-items-center justify-content-between flex-wrap">
                        <div className="flex align-items-center flex-wrap">
                            <div className="text-900 font-medium mr-3" style={{ minWidth: '120px' }}>{dateRangeLabel}</div>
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
                                            style={{ width: timeUnit === 'theo-ngay' ? '160px' : '130px' }}
                                            inputStyle={{ width: timeUnit === 'theo-ngay' ? '110px' : '80px' }}
                                            maxDate={endDate || undefined}
                                            showButtonBar
                                            panelClassName="date-picker-panel p-datepicker-panel report-filter-calendar"
                                            panelStyle={{
                                                width: '240px',
                                                maxWidth: '240px',
                                                position: 'absolute',
                                                zIndex: 9999
                                            }}
                                            appendTo={document.body}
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
                                            style={{ width: timeUnit === 'theo-ngay' ? '160px' : '130px' }}
                                            inputStyle={{ width: timeUnit === 'theo-ngay' ? '110px' : '80px' }}
                                            minDate={startDate || undefined}
                                            showButtonBar
                                            panelClassName="date-picker-panel p-datepicker-panel report-filter-calendar"
                                            panelStyle={{
                                                width: '240px',
                                                maxWidth: '240px',
                                                position: 'absolute',
                                                zIndex: 9999
                                            }}
                                            appendTo={document.body}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        {/* Search button on the right */}
                        <Button
                            label={searchButtonLabel}
                            icon="pi pi-search"
                            onClick={onSearch}
                            className="p-button-primary ml-auto mt-2 md:mt-0"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ReportFilter;
