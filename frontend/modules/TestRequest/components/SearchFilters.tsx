import React from 'react';
import { Button } from 'primereact/button';
import { Calendar } from 'primereact/calendar';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { FilterConfig } from '../types/types';

interface SearchFiltersProps {
    searchValue: string;
    setSearchValue: (value: string) => void;
    selectedPriority: any;
    setSelectedPriority: (value: any) => void;
    selectedSampleType: any;
    setSelectedSampleType: (value: any) => void;
    startDate: Date | null;
    setStartDate: (value: Date | null) => void;
    endDate: Date | null;
    setEndDate: (value: Date | null) => void;
    priorityOptions: any[];
    sampleTypeOptions: any[];
    onSearch: () => void;
    onReset: () => void;
}

const SearchFilters: React.FC<SearchFiltersProps> = ({
    searchValue,
    setSearchValue,
    selectedPriority,
    setSelectedPriority,
    selectedSampleType,
    setSelectedSampleType,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    priorityOptions,
    sampleTypeOptions,
    onSearch,
    onReset
}) => {
    const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            onSearch();
        }
    };

    return (
        <div className="card p-2 mb-2">
            <div className="flex flex-wrap gap-3">
                <span className="p-input-icon-left">
                    <i className="pi pi-search" />
                    <InputText
                        value={searchValue}
                        onChange={(e) => setSearchValue(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Tìm kiếm mã chỉ định..."
                        className="p-inputtext-sm"
                    />
                </span>
                <Dropdown
                    value={selectedPriority}
                    options={priorityOptions}
                    onChange={(e) => setSelectedPriority(e.value)}
                    placeholder="Mức ưu tiên"
                    className="p-inputtext-sm"
                />
                <Dropdown
                    value={selectedSampleType}
                    options={sampleTypeOptions}
                    onChange={(e) => setSelectedSampleType(e.value)}
                    placeholder="Mẫu xét nghiệm"
                    className="p-inputtext-sm"
                />
                <Calendar
                    value={startDate}
                    onChange={(e) => setStartDate(e.value as Date)}
                    placeholder="Từ ngày"
                    dateFormat="dd/mm/yy"
                    showIcon
                    className="p-inputtext-sm"
                />
                <Calendar
                    value={endDate}
                    onChange={(e) => setEndDate(e.value as Date)}
                    placeholder="Đến ngày"
                    dateFormat="dd/mm/yy"
                    showIcon
                    className="p-inputtext-sm"
                />
                <Button
                    label="Tìm kiếm"
                    icon="pi pi-search"
                    onClick={onSearch}
                    className="p-button-sm p-button-outlined"
                />
                <Button
                    icon="pi pi-refresh"
                    onClick={onReset}
                    severity="secondary"
                    rounded
                    className="p-button-sm p-button-outlined"
                    text
                />
            </div>
        </div>
    );
};

export default SearchFilters; 