import React from 'react';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { Calendar } from 'primereact/calendar';
import { Checkbox } from 'primereact/checkbox';
import GenericButton from '@/layout/components/GenericButton';

export interface FilterOption {
    label: string;
    value: any;
}

export interface FilterConfig {
    key: string;
    value: any;
    setValue: (value: any) => void;
    options: FilterOption[];
    placeholder?: string;
    tooltip?: string | { text: string; position?: 'top' | 'bottom' | 'left' | 'right' | 'mouse' };
    type?: 'search' | 'dropdown' | 'calendar' | 'checkbox'; // Add checkbox type
    showTime?: boolean; // Add showTime option for calendar
    dateFormat?: string; // Add dateFormat option for calendar
    hourFormat?: '12' | '24'; // Add hourFormat option for calendar
    label?: string; // Add label option for checkbox
}

interface TableHeaderProps {
    filters?: FilterConfig[];
    groupFilters?: FilterConfig[][]; // New prop for grouped filters
    onSearch: () => void;
    onReset: () => void;
    onAdd?: () => void;
    addButtonLabel?: string;
    customFilters?: React.ReactNode;
    addPermissions?: string[]; // New prop for add button permissions
}

export const TableHeader: React.FC<TableHeaderProps> = ({
    filters = [],
    groupFilters,
    onSearch,
    onReset,
    onAdd,
    addButtonLabel = 'Thêm mới',
    customFilters,
    addPermissions = [] // Default empty array
}) => {
    const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            onSearch();
        }
    };

    const renderFilter = (filter: FilterConfig) => {
        if (filter.type === 'search') {
            // Render InputText for search filters
            return (
                <InputText
                    key={filter.key}
                    value={filter.value}
                    onChange={(e) => filter.setValue(e.target.value)}
                    onKeyDown={handleKeyPress}
                    placeholder={filter.placeholder || "Tìm kiếm..."}
                    className="p-inputtext-sm"
                    tooltip={typeof filter.tooltip === 'string' ? filter.tooltip : filter.tooltip?.text}
                    tooltipOptions={{ position: typeof filter.tooltip === 'object' ? filter.tooltip?.position || 'top' : 'top' }}
                />
            );
        } else if (filter.type === 'calendar') {
            return (
                <Calendar
                    key={filter.key}
                    value={filter.value}
                    onChange={(e) => filter.setValue(e.value)}
                    dateFormat={filter.dateFormat || 'dd/mm/yy'}
                    placeholder={filter.placeholder}
                    showIcon
                    className="p-inputtext-sm"
                    showTime={filter.showTime}
                    hourFormat={filter.hourFormat || '24'}
                />
            );
        } else if (filter.type === 'checkbox') {
            // Render Checkbox for checkbox filters
            return (
                <div key={filter.key} className="flex align-items-center gap-2">
                    <Checkbox
                        inputId={filter.key}
                        checked={filter.value}
                        onChange={(e) => filter.setValue(e.checked)}
                        tooltip={typeof filter.tooltip === 'string' ? filter.tooltip : filter.tooltip?.text}
                        tooltipOptions={{ position: typeof filter.tooltip === 'object' ? filter.tooltip?.position || 'top' : 'top' }}
                    />
                    <label htmlFor={filter.key} className="text-sm cursor-pointer">
                        {filter.label || filter.placeholder}
                    </label>
                </div>
            );
        } else {
            // Render Dropdown for dropdown filters (default)
            return (
                <Dropdown
                    key={filter.key}
                    value={filter.value}
                    options={filter.options}
                    onChange={(e) => filter.setValue(e.value)}
                    placeholder={filter.placeholder || 'Lọc'}
                    className="p-inputtext-sm"
                    tooltip={typeof filter.tooltip === 'string' ? filter.tooltip : filter.tooltip?.text}
                    tooltipOptions={{ position: typeof filter.tooltip === 'object' ? filter.tooltip?.position || 'top' : 'top' }}
                    showClear
                />
            );
        }
    };

    return (
        <div className="flex flex-wrap justify-content-between">
            {/* Render grouped filters if provided */}
            {groupFilters ? (
                <div className="filter-wrap flex flex-column gap-2">
                    {groupFilters.map((filterGroup, groupIndex) => (
                        <div key={groupIndex} className="flex align-items-center gap-2 table-header-search">
                            {filterGroup.map(renderFilter)}

                            {/* Show search and reset buttons only on the last row */}
                            {groupIndex === groupFilters.length - 1 && (
                                <>
                                    {/* Custom Filters */}
                                    {customFilters}

                                    {/* Search button */}
                                    <GenericButton
                                        icon="pi pi-search"
                                        onClick={onSearch}
                                        className="p-button-sm p-button-outlined"
                                        tooltip="Tìm kiếm"
                                        tooltipOptions={{ position: 'top' }}
                                    />

                                    {/* Reset button */}
                                    <GenericButton
                                        icon="pi pi-refresh"
                                        onClick={onReset}
                                        severity="secondary"
                                        rounded
                                        className="p-button-sm p-button-outlined"
                                        text
                                        tooltip="Làm mới"
                                        tooltipOptions={{ position: 'top' }}
                                    />
                                </>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                /* Render single row filters (backward compatibility) */
                <div className="flex align-items-center gap-2 table-header-search">
                    {filters.map(renderFilter)}

                    {/* Custom Filters */}
                    {customFilters}

                    {/* Search button */}
                    <GenericButton
                        icon="pi pi-search"
                        onClick={onSearch}
                        className="p-button-sm p-button-outlined"
                        tooltip="Tìm kiếm"
                        tooltipOptions={{ position: 'top' }}
                    />

                    {/* Reset button */}
                    <GenericButton
                        icon="pi pi-refresh"
                        onClick={onReset}
                        severity="secondary"
                        className="p-button-sm p-button-outlined"
                        tooltip="Làm mới"
                        tooltipOptions={{ position: 'top' }}
                    />
                </div>
            )}
            {onAdd && (
                <div className="flex align-items-center">
                    <GenericButton
                        label={addButtonLabel}
                        icon="pi pi-plus"
                        className="p-button-outlined"
                        onClick={onAdd}
                        permissions={addPermissions}
                    />
                </div>
            )}
        </div>
    );
};