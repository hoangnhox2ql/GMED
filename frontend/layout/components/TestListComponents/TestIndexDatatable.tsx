import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { DataTable, DataTableValue } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { confirmDialog, ConfirmDialog } from 'primereact/confirmdialog';
import { showSuccess, showInfo, showWarn, showError } from '@/modules/admin/api/globalToast';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../../config/queryKeys';
import { GetTestIndexList } from '../../../app/api/TestIndexApi';
import { REFERENCE_STALE_TIME } from '../../../config/query';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';

export interface TestData {
    id: number;
    chiSoXetNghiem: string;
    stt: number;
    donVi: string;
    doTuoi: string;
    canNam1: string;
    canNam2: string;
    canNam3: string;
    canNam4: string;
    canNu1: string;
    canNu2: string;
    canNu3: string;
    canNu4: string;
    red: string;
    blue: string;
    yellow: string;
    giaTriBinhThuong: string;
    test_index_id?: string; // Add this to track the original API ID
}

interface TestIndexDatatableProps {
    testIndicesData?: any[]; // Data from API
    onDataChange?: (data: TestData[]) => void; // Callback to notify parent of changes
    testListId?: string; // Add testListId prop
    onApiUpdate?: (data: TestData[]) => Promise<boolean>; // Add callback for API update (test indices only)
    onFullUpdate?: (data: TestData[]) => Promise<boolean>; // Add callback for full form update
    formData?: any; // Form data from parent component
    readOnly?: boolean; // Add readOnly prop
}

const TestIndexDatatable: React.FC<TestIndexDatatableProps> = ({
    testIndicesData = [],
    onDataChange,
    testListId,
    onApiUpdate,
    onFullUpdate,
    formData,
    readOnly = false
}) => {
    const queryClient = useQueryClient();

    const [data, setData] = useState<TestData[]>([]);
    const [selectedItem, setSelectedItem] = useState<TestData | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [newRow, setNewRow] = useState<TestData | null>(null);
    const [originalData, setOriginalData] = useState<TestData[]>([]);
    const [isEditing, setIsEditing] = useState(false);
    const [testIndices, setTestIndices] = useState<any[]>([]);
    const [currentEditingCell, setCurrentEditingCell] = useState<{ rowId: number, field: string } | null>(null);

    // Parse ranges string to extract individual values
    const parseRanges = (rangeString: string) => {
        if (!rangeString) return ['', '', '', ''];
        const parts = rangeString.split('-');
        return [
            parts[0] || '',
            parts[1] || '',
            parts[2] || '',
            parts[3] || ''
        ];
    };

    // Convert API data to TestData format
    const convertApiDataToTestData = (apiData: any[]): TestData[] => {
        console.log('Converting API data to TestData format:', apiData);
        return apiData.map((item, index) => {
            const femaleRanges = parseRanges(item.ranges?.female || '');
            const maleRanges = parseRanges(item.ranges?.male || '');

            const result = {
                id: index + 1,
                chiSoXetNghiem: item.test_index?.alias || item.test_index?.index_name || item.index_name || item.alias || '',
                stt: item.order || index + 1,
                donVi: item.unit || '',
                doTuoi: item.range_age || '',
                canNam1: maleRanges[0],
                canNam2: maleRanges[1],
                canNam3: maleRanges[2],
                canNam4: maleRanges[3],
                canNu1: femaleRanges[0],
                canNu2: femaleRanges[1],
                canNu3: femaleRanges[2],
                canNu4: femaleRanges[3],
                red: item.ranges?.red || '',
                blue: item.ranges?.blue || '',
                yellow: item.ranges?.yellow || '', // UI shows yellow field
                giaTriBinhThuong: item.ranges?.normal_values || '',
                test_index_id: item.test_index_id || item._id
            };
            return result;
        });
    };

    // Update data when testIndicesData prop changes
    useEffect(() => {
        if (testIndicesData && testIndicesData.length > 0) {
            const convertedData = convertApiDataToTestData(testIndicesData);
            setData(convertedData);
            setOriginalData([...convertedData]);
        } else {
            setData([]);
            setOriginalData([]);
        }
    }, [testIndicesData]);

    // Notify parent component when data changes
    useEffect(() => {
        if (onDataChange) {
            onDataChange(data);
        }
    }, [data, onDataChange]);

    // Index picker options are loaded from the server on demand. The list API
    // caps limit at 100, so we use PrimeReact lazy virtual scroll: pre-size the
    // options array to the total with placeholders, fetch a page (100) as the
    // user scrolls into it (onLazyLoad), and re-query the server when they type
    // a search (onFilter). Placeholders are objects (not undefined) so the
    // dropdown's client filter never dereferences an empty slot.
    const INDEX_PAGE_SIZE = 100;
    const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const indexSearchRef = useRef<string>('');
    const loadedPagesRef = useRef<Set<number>>(new Set());
    const [indexLoading, setIndexLoading] = useState(false);

    const mapIndexOption = (it: any) => ({
        ...it,
        // label falls back to name/code when alias is empty (most seed aliases are)
        _label: it?.alias || it?.index_name || it?.test_index_code || '',
        // combined field so the client filter matches whatever the server matched
        _search: `${it?.test_index_code || ''} ${it?.index_name || ''} ${it?.alias || ''}`.trim(),
    });
    const indexPlaceholder = () => ({ _label: 'Đang tải…', _search: '', alias: undefined, __loading: true });

    // Fetch one page for the current search term and splice it into the sized array.
    const loadIndexPage = useCallback(async (page: number) => {
        if (page < 1 || loadedPagesRef.current.has(page)) return;
        loadedPagesRef.current.add(page);
        setIndexLoading(true);
        try {
            const res = await queryClient.fetchQuery({
                queryKey: queryKeys.testIndices.picker({ search: indexSearchRef.current, page }),
                queryFn: () => GetTestIndexList(page, INDEX_PAGE_SIZE, indexSearchRef.current),
                staleTime: REFERENCE_STALE_TIME,
            });
            const rows: any[] = (res && res.data) || [];
            setTestIndices(prev => {
                const next = [...prev];
                const start = (page - 1) * INDEX_PAGE_SIZE;
                rows.forEach((it, i) => { next[start + i] = mapIndexOption(it); });
                return next;
            });
        } catch (error) {
            loadedPagesRef.current.delete(page); // allow retry
            console.error('Error fetching test indices:', error);
        } finally {
            setIndexLoading(false);
        }
    }, []);

    // (Re)initialise options for a search term: read page 1 to learn the total,
    // pre-size the array with placeholders, then fill page 1.
    const initIndexOptions = useCallback(async (search: string) => {
        indexSearchRef.current = search;
        loadedPagesRef.current = new Set();
        setIndexLoading(true);
        try {
            const res = await queryClient.fetchQuery({
                queryKey: queryKeys.testIndices.picker({ search, page: 1 }),
                queryFn: () => GetTestIndexList(1, INDEX_PAGE_SIZE, search),
                staleTime: REFERENCE_STALE_TIME,
            });
            const rows: any[] = (res && res.data) || [];
            const total = res && typeof res.total === 'number' ? res.total : rows.length;
            const sized: any[] = Array.from({ length: total }, () => indexPlaceholder());
            rows.forEach((it, i) => { sized[i] = mapIndexOption(it); });
            loadedPagesRef.current.add(1);
            setTestIndices(sized);
        } catch (error) {
            console.error('Error fetching test indices:', error);
        } finally {
            setIndexLoading(false);
        }
    }, []);

    // onLazyLoad fires as the user scrolls — load every page that overlaps the
    // requested [first,last) range for the CURRENT search term.
    const onIndexLazyLoad = useCallback((event: any) => {
        const first = event?.first ?? 0;
        const last = event?.last ?? INDEX_PAGE_SIZE;
        const firstPage = Math.floor(first / INDEX_PAGE_SIZE) + 1;
        const lastPage = Math.floor(Math.max(0, last - 1) / INDEX_PAGE_SIZE) + 1;
        for (let p = firstPage; p <= lastPage; p++) loadIndexPage(p);
    }, [loadIndexPage]);

    // The lazy dropdown's built-in filter does not work in lazy mode, so we drive
    // search ourselves: onFilter (debounced) re-initialises the option list for
    // the typed term; scrolling within the results keeps paging via onLazyLoad.
    const handleIndexFilter = useCallback((query: string) => {
        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = setTimeout(() => { initIndexOptions(query || ''); }, 300);
    }, [initIndexOptions]);

    // Load the first page on mount.
    useEffect(() => {
        initIndexOptions('');
        return () => { if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current); };
    }, [initIndexOptions]);

    // Effect để debug data changes - remove debug logs
    useEffect(() => {
        // Removed debug console.logs for cleaner production code
    }, [data, newRow, isAdding, isEditing]);

    // Effect để handle auto-commit khi click vào cell khác
    useEffect(() => {
        const handleCellClick = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            const cell = target.closest('.p-editable-column');

            // Kiểm tra xem click có phải vào dropdown components không
            const isDropdownClick = target.closest('.p-dropdown') ||
                target.closest('.p-dropdown-panel') ||
                target.closest('.p-dropdown-items-wrapper') ||
                target.classList.contains('p-dropdown-trigger') ||
                target.classList.contains('p-dropdown-trigger-icon') ||
                target.classList.contains('pi-chevron-down') ||
                target.classList.contains('pi-angle-down') ||
                target.closest('.p-dropdown-trigger') ||
                target.closest('.p-dropdown-filter-container');

            // Nếu click vào dropdown components, không commit cell
            if (isDropdownClick) {
                return;
            }

            if (cell && !cell.classList.contains('p-cell-editing') && currentEditingCell) {
                // Đang click vào cell khác khi có cell đang edit
                // PrimeReact sẽ tự động commit cell hiện tại
                setTimeout(() => {
                    const editingCell = document.querySelector('.p-cell-editing input, .p-cell-editing .p-dropdown');
                    if (editingCell) {
                        (editingCell as HTMLElement).blur();
                    }
                }, 10);
            }
        };

        if (isEditing || isAdding) {
            document.addEventListener('click', handleCellClick, true);
        }

        return () => {
            document.removeEventListener('click', handleCellClick, true);
        };
    }, [isEditing, isAdding, currentEditingCell]);

    // Tạo dòng mới trống
    const createEmptyRow = (): TestData => {
        const maxStt = data.length > 0 ? Math.max(...data.map(item => item.stt)) : 0;
        const maxId = data.length > 0 ? Math.max(...data.map(item => item.id)) : 0;
        return {
            id: maxId + 1,
            chiSoXetNghiem: '',
            stt: maxStt + 1,
            donVi: '',
            doTuoi: '',
            canNam1: '',
            canNam2: '',
            canNam3: '',
            canNam4: '',
            canNu1: '',
            canNu2: '',
            canNu3: '',
            canNu4: '',
            red: '',
            blue: '',
            yellow: '',
            giaTriBinhThuong: '',
            test_index_id: ''
        };
    };

    // Xử lý thêm mới
    const handleAdd = () => {
        const emptyRow = createEmptyRow();
        setNewRow(emptyRow);
        setIsAdding(true);
        setOriginalData([...data]);
    };

    // Xử lý sửa
    const handleEdit = () => {
        setIsEditing(true);
        setOriginalData([...data]);
    };

    // Xử lý xóa
    const handleDelete = () => {
        if (!selectedItem) {
            showWarn('Vui lòng chọn dòng cần xóa', 'Cảnh báo');
            return;
        }

        confirmDialog({
            message: `Bạn có chắc chắn muốn xóa dòng được chọn?`,
            header: 'Xác nhận xóa',
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                const newData = data.filter(item => item.id !== selectedItem.id);
                setData(newData);
                setSelectedItem(null);
                setIsEditing(false);
                showSuccess('Đã xóa thành công', 'Thành công');
            }
        });
    };

    // Xử lý hủy
    const handleCancel = () => {
        setData([...originalData]);
        setIsEditing(false);
        setSelectedItem(null);
        setIsAdding(false);
        setNewRow(null);
        setCurrentEditingCell(null);
        setOriginalData([]);
        showInfo('Đã hủy các thay đổi', 'Đã hủy');
    };

    // Validation function for test data
    const validateTestData = (data: TestData[]): { isValid: boolean; errors: string[] } => {
        const errors: string[] = [];

        data.forEach((item, index) => {
            if (!item.chiSoXetNghiem || item.chiSoXetNghiem.trim() === '') {
                errors.push(`Dòng ${index + 1}: Chỉ số xét nghiệm không được để trống`);
            }
            if (!item.stt || item.stt <= 0) {
                errors.push(`Dòng ${index + 1}: STT phải là số dương`);
            }
        });

        // Check for duplicate STT
        const sttValues = data.map(item => item.stt).filter(stt => stt > 0);
        const duplicateSTT = sttValues.filter((stt, index) => sttValues.indexOf(stt) !== index);
        if (duplicateSTT.length > 0) {
            errors.push(`STT bị trùng lặp: ${duplicateSTT.join(', ')}`);
        }

        return { isValid: errors.length === 0, errors };
    };

    // Xử lý lưu
    const handleSave = async () => {
        console.log('Save button clicked', {
            isAdding,
            isEditing,
            hasTestListId: !!testListId,
            hasOnApiUpdate: !!onApiUpdate,
            hasOnFullUpdate: !!onFullUpdate,
            dataLength: data.length,
            formData: formData
        });

        let currentDataToSave = [...data];

        // Handle adding new row
        if (isAdding && newRow) {
            const hasData = Object.values(newRow).some(value =>
                value !== '' && value !== null && value !== undefined
            );

            if (hasData) {
                currentDataToSave = [...data, { ...newRow }];
                setData(currentDataToSave);
            }
            setIsAdding(false);
            setNewRow(null);
        }

        // Validate data before saving
        const validation = validateTestData(currentDataToSave);
        if (!validation.isValid) {
            showError(validation.errors.join('; '), 'Lỗi dữ liệu', { life: 5000 });
            return;
        }

        // Call API update if available and we have testListId
        if (testListId && (onFullUpdate || onApiUpdate)) {
            try {
                // Use onFullUpdate if available (includes form data), otherwise fall back to onApiUpdate
                const updateFunction = onFullUpdate || onApiUpdate;
                const success = await updateFunction!(currentDataToSave);


                showSuccess(onFullUpdate ? 'Đã lưu và cập nhật toàn bộ dịch vụ thành công' : 'Đã lưu và cập nhật dữ liệu thành công', 'Thành công');

                // Update the original data to reflect the saved state
                setOriginalData([...currentDataToSave]);

            } catch (error) {
                console.error('Error updating test indices:', error);
                // Rollback changes on API failure
                setData([...originalData]);
                if (isAdding) {
                    setIsAdding(true);
                    setNewRow(newRow);
                }
                return;
            }
        } else {
            // Local save only (when no API update function provided)
            showSuccess('Đã lưu thành công', 'Thành công');
            // Update the original data for local save as well
            setOriginalData([...currentDataToSave]);
        }

        // Reset editing states
        setIsEditing(false);
        setSelectedItem(null);
        setCurrentEditingCell(null);
    };

    // Dropdown editor cho cột chỉ số xét nghiệm
    const testIndexDropdownEditor = (options: any) => {
        const currentValue = options.value || '';

        return (
            <Dropdown
                value={currentValue}
                options={testIndices}
                optionLabel="_label" // alias, hoặc tên/mã khi alias trống
                optionValue="alias" // Lưu giá trị alias để hiển thị
                onChange={(e) => {
                    options.editorCallback(e.value);
                }}
                placeholder="Chọn chỉ số xét nghiệm"
                filter
                onFilter={(e) => handleIndexFilter(e.filter)}
                filterPlaceholder="Tìm theo mã/tên chỉ số..."
                resetFilterOnHide
                virtualScrollerOptions={{
                    lazy: true,
                    onLazyLoad: onIndexLazyLoad,
                    itemSize: 38,
                    delay: 200,
                }}
                style={{
                    width: '100%',
                    maxWidth: '100%',
                    height: '100%',
                    border: 'none',
                    outline: 'none',
                    boxShadow: 'none',
                    background: 'transparent',
                    overflow: 'hidden'
                }}
                className="dropdown-no-icon"
                panelStyle={{ zIndex: 9999 }}
                itemTemplate={(item) => (
                    <div>
                        <div style={{ fontWeight: 'bold' }}>{item.alias || item.index_name}</div>
                        <div style={{ fontSize: '0.8em', color: '#666' }}>
                            {item.index_name} ({item.test_index_code})
                        </div>
                    </div>
                )}
                autoFocus
            />
        );
    };

    // Cell editor cho việc chỉnh sửa (các cột khác)
    const cellEditor = (options: any) => {
        const currentValue = options.value || '';

        return (
            <InputText
                value={currentValue}
                onChange={(e) => {
                    options.editorCallback(e.target.value);
                }}
                style={{
                    width: '100%',
                    maxWidth: '100%',
                    height: '100%',
                    border: 'none',
                    outline: 'none',
                    boxShadow: 'none',
                    background: 'transparent',
                    padding: '0',
                    margin: '0',
                    fontSize: 'inherit',
                    fontFamily: 'inherit',
                    lineHeight: 'inherit',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                }}
                autoFocus
            />
        );
    };

    // Xử lý khi bắt đầu chỉnh sửa cell
    const onCellEditInit = useCallback((e: any) => {
        const { rowData, field, originalEvent } = e;
        const newCellKey = { rowId: rowData.id, field };

        setCurrentEditingCell(newCellKey);
    }, []);

    // Xử lý khi hoàn thành chỉnh sửa cell
    const onCellEditComplete = useCallback((e: any) => {
        let { rowData, newValue, field, originalEvent } = e;

        if (isAdding && newRow && rowData.id === newRow.id) {
            // Đang thêm mới - cập nhật newRow
            setNewRow(prevNewRow => {
                if (!prevNewRow) return null;
                let updatedNewRow = { ...prevNewRow, [field]: newValue };

                // Nếu field là chiSoXetNghiem, cập nhật test_index_id và đảm bảo hiển thị đúng tên
                if (field === 'chiSoXetNghiem') {
                    const selectedTestIndex = testIndices.find(item => item.alias === newValue || item.index_name === newValue);
                    if (selectedTestIndex) {
                        updatedNewRow.test_index_id = selectedTestIndex._id;
                        updatedNewRow.chiSoXetNghiem = selectedTestIndex.alias || selectedTestIndex.index_name;
                    }
                }

                // Nếu field là stt, đảm bảo nó là số
                if (field === 'stt') {
                    const numValue = parseInt(newValue);
                    if (!isNaN(numValue)) {
                        updatedNewRow.stt = numValue;
                    }
                }

                return updatedNewRow;
            });
        } else {
            // Đang sửa - cập nhật data
            setData(prevData => {
                return prevData.map(item => {
                    if (item.id === rowData.id) {
                        let updatedItem = { ...item, [field]: newValue };

                        // Nếu field là chiSoXetNghiem, cập nhật test_index_id và đảm bảo hiển thị đúng tên
                        if (field === 'chiSoXetNghiem') {
                            const selectedTestIndex = testIndices.find(testIndex => testIndex.alias === newValue || testIndex.index_name === newValue);
                            if (selectedTestIndex) {
                                updatedItem.test_index_id = selectedTestIndex._id;
                                updatedItem.chiSoXetNghiem = selectedTestIndex.alias || selectedTestIndex.index_name;
                            }
                        }

                        // Nếu field là stt, đảm bảo nó là số
                        if (field === 'stt') {
                            const numValue = parseInt(newValue);
                            if (!isNaN(numValue)) {
                                updatedItem.stt = numValue;
                            }
                        }

                        return updatedItem;
                    }
                    return item;
                });
            });
        }

        // Clear current editing cell
        setCurrentEditingCell(null);
    }, [isAdding, newRow, testIndices]);

    // Xử lý khi hủy chỉnh sửa cell
    const onCellEditCancel = useCallback((e: any) => {
        setCurrentEditingCell(null);
    }, []);

    // Xử lý selection change
    const onSelectionChange = (e: any) => {
        const selected = e.value as TestData;
        setSelectedItem(selected);
    };

    // Dữ liệu hiển thị (bao gồm dòng mới nếu đang thêm)
    const displayData = useMemo(() => {
        let result = [...data]; // Luôn tạo copy mới

        if (isAdding && newRow) {
            // Đảm bảo newRow có đầy đủ dữ liệu và id duy nhất
            const completeNewRow = {
                ...newRow,
                id: newRow.id, // Đảm bảo id stable
                // Đảm bảo không có field nào bị undefined
                chiSoXetNghiem: newRow.chiSoXetNghiem || '',
                stt: typeof newRow.stt === 'number' ? newRow.stt : 0,
                donVi: newRow.donVi || '',
                doTuoi: newRow.doTuoi || '',
                canNam1: newRow.canNam1 || '',
                canNam2: newRow.canNam2 || '',
                canNam3: newRow.canNam3 || '',
                canNam4: newRow.canNam4 || '',
                canNu1: newRow.canNu1 || '',
                canNu2: newRow.canNu2 || '',
                canNu3: newRow.canNu3 || '',
                canNu4: newRow.canNu4 || '',
                red: newRow.red || '',
                blue: newRow.blue || '',
                yellow: newRow.yellow || '',
                giaTriBinhThuong: newRow.giaTriBinhThuong || '',
                test_index_id: newRow.test_index_id || ''
            };
            result.push(completeNewRow);
        }

        return result;
    }, [data, newRow, isAdding]);

    // Template body với improved rendering và stable keys
    const bodyTemplate = (rowData: TestData, field: keyof TestData) => {
        const value = rowData[field];
        return (
            <span title={String(value || '')}>
                {value || ''}
            </span>
        );
    };

    return (
        <div className="p-1">
            <ConfirmDialog />

            <style>
                {`
                    /* Tự động commit cell edit khi click vào cell khác */
                    .p-datatable-tbody > tr > td.p-editable-column:not(.p-cell-editing) {
                        cursor: pointer;
                    }
                    
                    /* Hiệu ứng khi hover lên cell có thể edit */
                    .p-datatable-tbody > tr > td.p-editable-column:not(.p-cell-editing):hover {
                        background-color: #f8f9fa;
                    }
                    
                    /* Style cho cell đang được edit */
                    .p-datatable-tbody > tr > td.p-cell-editing {
                        background-color: #e3f2fd;
                    }
                    
                    /* Ẩn icon dropdown */
                    .dropdown-no-icon .p-dropdown-trigger {
                        display: none !important;
                    }
                    
                    /* Đảm bảo dropdown vẫn có thể click được */
                    .dropdown-no-icon .p-dropdown-label {
                        cursor: pointer;
                        padding-right: 0.5rem;
                    }
                `}
            </style>

            <DataTable
                value={displayData}
                editMode={(isEditing || isAdding) && !readOnly ? "cell" : undefined}
                dataKey="id"
                selectionMode={(isEditing || isAdding) || readOnly ? undefined : "single"}
                selection={(isEditing || isAdding) || readOnly ? undefined : selectedItem}
                onSelectionChange={(isEditing || isAdding) || readOnly ? undefined : onSelectionChange}
                tableStyle={{
                    minWidth: '100rem',
                    tableLayout: 'fixed',
                    width: '100%'
                }}
                scrollable
                scrollHeight="400px"
                className="mt-3"
                cellSelection={(isEditing || isAdding) ? true : undefined}
                emptyMessage="Không có dữ liệu chỉ số xét nghiệm."
                rowHover={!(isEditing || isAdding)}
                responsiveLayout="stack"
                breakpoint="960px"
                key={`datatable-${displayData.length}-${isEditing}-${isAdding}`}
            >
                <Column
                    field="chiSoXetNghiem"
                    header="Chỉ số xét nghiệm"
                    body={(rowData) => bodyTemplate(rowData, 'chiSoXetNghiem')}
                    editor={(isEditing || isAdding) && !readOnly ? testIndexDropdownEditor : undefined}
                    style={{
                        minWidth: '150px',
                        maxWidth: '150px',
                        width: '150px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="stt"
                    header="STT"
                    body={(rowData) => bodyTemplate(rowData, 'stt')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '80px',
                        maxWidth: '80px',
                        width: '80px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="donVi"
                    header="Đơn vị"
                    body={(rowData) => bodyTemplate(rowData, 'donVi')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="doTuoi"
                    header="Độ tuổi"
                    body={(rowData) => bodyTemplate(rowData, 'doTuoi')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="canNam1"
                    header="Cận nam 1"
                    body={(rowData) => bodyTemplate(rowData, 'canNam1')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="canNam2"
                    header="Cận nam 2"
                    body={(rowData) => bodyTemplate(rowData, 'canNam2')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="canNam3"
                    header="Cận nam 3"
                    body={(rowData) => bodyTemplate(rowData, 'canNam3')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="canNam4"
                    header="Cận nam 4"
                    body={(rowData) => bodyTemplate(rowData, 'canNam4')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="canNu1"
                    header="Cận nữ 1"
                    body={(rowData) => bodyTemplate(rowData, 'canNu1')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="canNu2"
                    header="Cận nữ 2"
                    body={(rowData) => bodyTemplate(rowData, 'canNu2')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="canNu3"
                    header="Cận nữ 3"
                    body={(rowData) => bodyTemplate(rowData, 'canNu3')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="canNu4"
                    header="Cận nữ 4"
                    body={(rowData) => bodyTemplate(rowData, 'canNu4')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="red"
                    header="Red"
                    body={(rowData) => bodyTemplate(rowData, 'red')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="blue"
                    header="Blue"
                    body={(rowData) => bodyTemplate(rowData, 'blue')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="yellow"
                    header="Yellow"
                    body={(rowData) => bodyTemplate(rowData, 'yellow')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '100px',
                        maxWidth: '100px',
                        width: '100px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />

                <Column
                    field="giaTriBinhThuong"
                    header="Giá trị bình thường"
                    body={(rowData) => bodyTemplate(rowData, 'giaTriBinhThuong')}
                    editor={(isEditing || isAdding) && !readOnly ? cellEditor : undefined}
                    style={{
                        minWidth: '150px',
                        maxWidth: '150px',
                        width: '150px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    onCellEditInit={(isEditing || isAdding) && !readOnly ? onCellEditInit : undefined}
                    onCellEditComplete={(isEditing || isAdding) && !readOnly ? onCellEditComplete : undefined}
                    onCellEditCancel={(isEditing || isAdding) && !readOnly ? onCellEditCancel : undefined}
                />
            </DataTable>

            {!readOnly && (
                <div className="flex gap-2 p-2" style={{ backgroundColor: '#0066CC' }}>
                    <Button
                        label="Thêm"
                        icon="pi pi-plus"
                        text
                        onClick={handleAdd}
                        disabled={isAdding || isEditing}
                        style={{
                            color: 'white',
                            backgroundColor: 'transparent',
                            border: 'none'
                        }}
                        className="hover:bg-gray-300 transition-colors duration-200"
                    />

                    <Button
                        label="Sửa"
                        icon="pi pi-pencil"
                        text
                        onClick={handleEdit}
                        disabled={isAdding || isEditing}
                        style={{
                            color: 'white',
                            backgroundColor: 'transparent',
                            border: 'none'
                        }}
                        className="hover:bg-gray-300 transition-colors duration-200"
                    />

                    <Button
                        label="Xóa"
                        icon="pi pi-trash"
                        text
                        onClick={handleDelete}
                        disabled={isAdding || !selectedItem}
                        style={{
                            color: 'white',
                            backgroundColor: 'transparent',
                            border: 'none'
                        }}
                        className="hover:bg-gray-300 transition-colors duration-200"
                    />

                    <Button
                        label="Hủy"
                        icon="pi pi-times"
                        text
                        onClick={handleCancel}
                        disabled={!isAdding && !isEditing}
                        style={{
                            color: 'white',
                            backgroundColor: 'transparent',
                            border: 'none'
                        }}
                        className="hover:bg-gray-300 transition-colors duration-200"
                    />

                    <Button
                        label="Lưu"
                        icon="pi pi-save"
                        text
                        onClick={handleSave}
                        disabled={!isAdding && !isEditing}
                        style={{
                            color: 'white',
                            backgroundColor: 'transparent',
                            border: 'none'
                        }}
                        className="hover:bg-gray-300 transition-colors duration-200"
                        tooltip={testListId ? (onFullUpdate ? "Lưu và cập nhật toàn bộ dịch vụ lên server" : "Lưu và cập nhật dữ liệu lên server") : "Lưu dữ liệu cục bộ"}
                        tooltipOptions={{ position: 'top' }}
                    />
                </div>
            )}
        </div>
    );
};

export default TestIndexDatatable;
