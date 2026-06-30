import React, { useState } from 'react';
import { InputText } from 'primereact/inputtext';
import { Calendar } from 'primereact/calendar';
import { Dropdown } from 'primereact/dropdown';
import { Button } from 'primereact/button';
import GenericButton from './GenericButton';

interface SearchFilterProps {
    onSearch: (searchParams: any) => void;
    showKeywordSearch?: boolean;
    showCategorySelect?: boolean;
    showCategory2Select?: boolean;
    showCategory3Select?: boolean;
    showPrioritySelect?: boolean;
    showStatusSelect?: boolean;
    showDateRange?: boolean;
    showDate?: boolean;
    showCategory2Label?: boolean;
    showCategory3Label?: boolean;
    showKeywordLabel?: boolean;
    showPriorityLabel?: boolean;
    showCategoryLabel?: boolean;
    showStatusLabel?: boolean;
    showSampleTypeSelect?: boolean;
    showSampleTypeLabel?: boolean;
    showCustomText?: boolean;
    showCustomTextLabel?: string;
    placeholderKeyword?: string;
    placeholderCategory?: string;
    placeholderPriority?: string;
    placeholderDateStart?: string;
    placeholderDateEnd?: string;
    placeholderCategory2?: string;
    placeholderCategory3?: string;
    placeholderDate?: string;
    placeholderStatus?: string;
    placeholderSampleType?: string;
    placeholderCustomText?: string;
    categoryOptions?: { label: string; value: string }[];
    priorityOptions?: { label: string; value: string }[];
    statusOptions?: { label: string; value: number }[];
    sampleTypeOptions?: { label: string; value: string }[];
    buttonLabel?: string;
    onChangeKeyword?: (value: string) => void;
    onChangeCategory?: (value: any) => void;
    onChangeCategory2?: (value: any) => void;
    onChangeCategory3?: (value: any) => void;
    onChangePriority?: (value: any) => void;
    onChangeStatus?: (value: any) => void;
    onChangeSampleType?: (value: any) => void;
    onChangeDateStart?: (date: Date | null) => void;
    onChangeDateEnd?: (date: Date | null) => void;
    onChangeDate?: (date: Date | null) => void;
    onChangeCustomText?: (value: string) => void;
    // Add controlled input props
    keywordValue?: string;
    categoryValue?: any;
    category2Value?: any;
    category3Value?: any;
    priorityValue?: any;
    statusValue?: any;
    sampleTypeValue?: any;
    startDateValue?: Date | null;
    endDateValue?: Date | null;
    dateValue?: Date | null;
    customTextValue?: string;
    onReset?: () => void;
}

const SearchFilter: React.FC<SearchFilterProps> = ({
    onSearch,
    showKeywordSearch = false,
    showCategorySelect = false,
    showCategory2Select = false,
    showCategory3Select = false,
    showCategory2Label = false,
    showCategory3Label = false,
    showPrioritySelect = false,
    showStatusSelect = false,
    showSampleTypeSelect = false,
    showDateRange = false,
    showDate = false,
    showKeywordLabel = false,
    showPriorityLabel = false,
    showCategoryLabel = false,
    showStatusLabel = false,
    showSampleTypeLabel = false,
    showCustomText = false,
    showCustomTextLabel = false,
    placeholderKeyword = 'Nhập từ khóa',
    placeholderCategory = 'Chọn mẫu xét nghiệm',
    placeholderPriority = 'Chọn mức độ ưu tiên',
    placeholderDateStart = 'Thời gian bắt đầu',
    placeholderCategory2 = 'Chọn danh mục 2',
    placeholderCategory3 = 'Chọn danh mục 3',
    placeholderDateEnd = 'Thời gian kết thúc',
    placeholderDate = 'Thời gian',
    placeholderStatus = 'Chọn trạng thái',
    placeholderSampleType = 'Chọn loại mẫu',
    placeholderCustomText = 'Nhập văn bản',
    categoryOptions = [],
    priorityOptions = [],
    statusOptions = [],
    sampleTypeOptions = [],
    buttonLabel = 'Tìm kiếm',
    onChangeKeyword,
    onChangeCategory,
    onChangeCategory2,
    onChangeCategory3,
    onChangePriority,
    onChangeStatus,
    onChangeSampleType,
    onChangeDateStart,
    onChangeDateEnd,
    onChangeDate,
    onChangeCustomText,
    // Add controlled props with defaults
    keywordValue,
    categoryValue,
    category2Value,
    category3Value,
    priorityValue,
    statusValue,
    sampleTypeValue,
    startDateValue,
    endDateValue,
    dateValue,
    customTextValue,
    onReset
}) => {
    const [keyword, setKeyword] = useState('');
    const [category, setCategory] = useState<any>(null);
    const [category2, setCategory2] = useState<any>(null);
    const [category3, setCategory3] = useState<any>(null);
    const [priority, setPriority] = useState<any>(null);
    const [status, setStatus] = useState<any>(null);
    const [sampleType, setSampleType] = useState<any>(null);
    const [dateStart, setDateStart] = useState<Date | null>(null);
    const [dateEnd, setDateEnd] = useState<Date | null>(null);
    const [date, setDate] = useState<Date | null>(null);
    const [customText, setCustomText] = useState('');

    // Use either controlled values or internal state
    const currentKeyword = keywordValue !== undefined ? keywordValue : keyword;
    const currentCategory = categoryValue !== undefined ? categoryValue : category;
    const currentCategory2 = category2Value !== undefined ? category2Value : category2;
    const currentCategory3 = category3Value !== undefined ? category3Value : category3;
    const currentPriority = priorityValue !== undefined ? priorityValue : priority;
    const currentStatus = statusValue !== undefined ? statusValue : status;
    const currentSampleType = sampleTypeValue !== undefined ? sampleTypeValue : sampleType;
    const currentDateStart = startDateValue !== undefined ? startDateValue : dateStart;
    const currentDateEnd = endDateValue !== undefined ? endDateValue : dateEnd;
    const currentDate = dateValue !== undefined ? dateValue : date;
    const currentCustomText = customTextValue !== undefined ? customTextValue : customText;

    // Handle keyword change
    const handleKeywordChange = (value: string) => {
        if (onChangeKeyword) {
            onChangeKeyword(value);
        } else {
            setKeyword(value);
        }
    };

    // Handle category change
    const handleCategoryChange = (value: any) => {
        if (onChangeCategory) {
            onChangeCategory(value);
        } else {
            setCategory(value);
        }
    };

    // Handle category2 change
    const handleCategory2Change = (value: any) => {
        if (onChangeCategory2) {
            onChangeCategory2(value);
        } else {
            setCategory2(value);
        }
    };

    // Handle category3 change
    const handleCategory3Change = (value: any) => {
        if (onChangeCategory3) {
            onChangeCategory3(value);
        } else {
            setCategory3(value);
        }
    };

    // Handle priority change
    const handlePriorityChange = (value: any) => {
        if (onChangePriority) {
            onChangePriority(value);
        } else {
            setPriority(value);
        }
    };

    // Handle status change
    const handleStatusChange = (value: any) => {
        if (onChangeStatus) {
            onChangeStatus(value);
        } else {
            setStatus(value);
        }
    };

    // Handle sample type change
    const handleSampleTypeChange = (value: any) => {
        if (onChangeSampleType) {
            onChangeSampleType(value);
        } else {
            setSampleType(value);
        }
    };

    // Handle dateStart change
    const handleDateStartChange = (date: Date | null) => {
        if (onChangeDateStart) {
            onChangeDateStart(date);
        } else {
            setDateStart(date);
        }
    };

    // Handle dateEnd change
    const handleDateEndChange = (date: Date | null) => {
        if (onChangeDateEnd) {
            onChangeDateEnd(date);
        } else {
            setDateEnd(date);
        }
    };

    // Handle date change
    const handleDateChange = (date: Date | null) => {
        if (onChangeDate) {
            onChangeDate(date);
        } else {
            setDate(date);
        }
    };

    // Handle custom text change
    const handleCustomTextChange = (value: string) => {
        if (onChangeCustomText) {
            onChangeCustomText(value);
        } else {
            setCustomText(value);
        }
    };

    const handleSearch = () => {
        onSearch({
            keyword: currentKeyword,
            category: currentCategory?.value || '',
            category2: currentCategory2?.value || '',
            category3: currentCategory3?.value || '',
            priority: currentPriority?.value || '',
            status: currentStatus?.value || '',
            sample_type: currentSampleType?.value || '',
            dateStart: currentDateStart,
            dateEnd: currentDateEnd,
            date: currentDate,
            customText: currentCustomText
        });
    };

    return (
        <div className="card flex flex-wrap gap-2 p-2 bg-white rounded-md shadow-md items-center" style={{ borderRadius: '0px', margin: '0px', padding: '0px', width: '100%', display: 'flex', flexWrap: 'wrap', gap: '8px', backgroundColor: '#fff', boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)', alignItems: 'center' }}>
            {showKeywordSearch && (
                <>
                    <span className="text-base font-bold my-auto flex items-center" style={{ height: '38px', display: 'flex', alignItems: 'center' }}>Tìm kiếm:</span>
                    <span className="p-input-icon-left flex-grow-1" style={{ width: 'auto' }}>
                        <i className="pi pi-search" />
                        <InputText value={currentKeyword} onChange={(e) => handleKeywordChange(e.target.value)} placeholder={placeholderKeyword} className="w-full" />
                    </span>
                    <span className="text-base font-bold my-auto flex items-center whitespace-nowrap" style={{ height: '38px', display: 'flex', alignItems: 'center' }}>Tìm kiếm nâng cao:</span>
                </>
            )}

            {showPrioritySelect && (
                <>
                    {showPriorityLabel && <span className="text-base">Tìm kiếm theo:</span>}
                    <Dropdown value={currentPriority} onChange={(e) => handlePriorityChange(e.value)} options={priorityOptions} placeholder={placeholderPriority} className="flex-grow-1" style={{ width: '188px' }} />
                </>
            )}

            {showCategorySelect && (
                <>
                    {showCategoryLabel && <span className="text-base">Tìm kiếm theo:</span>}
                    <Dropdown value={currentCategory} onChange={(e) => handleCategoryChange(e.value)} options={categoryOptions} placeholder={placeholderCategory} className="flex-grow-1" style={{ width: 'auto' }} />
                </>
            )}

            {showCategory2Select && (
                <>
                    {showCategory2Label && <span className="text-base">Tìm kiếm theo:</span>}
                    <Dropdown value={currentCategory2} onChange={(e) => handleCategory2Change(e.value)} options={categoryOptions} placeholder={placeholderCategory2} className="flex-grow-1" style={{ width: 'auto' }} />
                </>
            )}

            {showCategory3Select && (
                <>
                    {showCategory3Label && <span className="text-base">Tìm kiếm theo:</span>}
                    <Dropdown value={currentCategory3} onChange={(e) => handleCategory3Change(e.value)} options={categoryOptions} placeholder={placeholderCategory3} className="flex-grow-1" style={{ width: 'auto' }} />
                </>
            )}

            {showStatusSelect && (
                <>
                    {showStatusLabel && <span className="text-base">Tìm kiếm theo:</span>}
                    <Dropdown value={currentStatus} onChange={(e) => handleStatusChange(e.value)} options={statusOptions} placeholder={placeholderStatus} className="flex-grow-1" style={{ width: '160px' }} />
                </>
            )}

            {showSampleTypeSelect && (
                <>
                    {showSampleTypeLabel && <span className="text-base">Tìm kiếm theo loại mẫu:</span>}
                    <Dropdown
                        value={currentSampleType}
                        onChange={(e) => handleSampleTypeChange(e.value)}
                        options={sampleTypeOptions}
                        placeholder={placeholderSampleType}
                        className="flex-grow-1"
                        style={{ maxWidth: '146px' }}
                    />
                </>
            )}

            {showDateRange && (
                <>
                    <Calendar value={currentDateStart} onChange={(e) => handleDateStartChange(e.value ?? null)} showIcon placeholder={placeholderDateStart} className="flex-grow-1" style={{ width: '165px' }} dateFormat="dd/mm/yy" />
                    <Calendar value={currentDateEnd} onChange={(e) => handleDateEndChange(e.value ?? null)} showIcon placeholder={placeholderDateEnd} className="flex-grow-1" style={{ width: '165px' }} dateFormat="dd/mm/yy" />
                </>
            )}

            {showDate && <Calendar value={currentDate} onChange={(e) => handleDateChange(e.value ?? null)} showIcon placeholder={placeholderDate} className="flex-grow-1" style={{ width: 'auto' }} dateFormat="dd/mm/yy" />}

            {showCustomText && (
                <>
                    {showCustomTextLabel && <span className="text-base">Nhập văn bản:</span>}
                    <span className="p-input-icon-left flex-grow-1" style={{ width: 'auto' }}>
                        <i className="pi pi-pencil" />
                        <InputText
                            value={currentCustomText}
                            onChange={(e) => handleCustomTextChange(e.target.value)}
                            placeholder={placeholderCustomText}
                            className="w-full"
                        />
                    </span>
                </>
            )}

            <GenericButton
                onClick={handleSearch}
                label="Tìm kiếm"
                className="p-button-sm"
                style={{
                    height: '38px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}
            />
            {onReset && (
                <GenericButton
                    icon="pi pi-refresh"
                    onClick={onReset}
                    className="p-button-sm p-button-outlined"
                    style={{
                        width: '38px',
                        height: '38px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}
                />
            )}
        </div>
    );
};

export default SearchFilter;