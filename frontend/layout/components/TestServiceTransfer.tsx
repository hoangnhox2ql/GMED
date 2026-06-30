// TestServiceTransfer.tsx
'use client';

import React, { useState, useEffect } from 'react';

import { Button } from 'primereact/button';
import { Checkbox, CheckboxChangeEvent } from 'primereact/checkbox';
import { InputText } from 'primereact/inputtext';

import { GetTestIndexList } from '@/app/api/TestIndexApi';
import { api } from '@/modules/admin/api/api';

interface TransferComponentProps {
    onDataChange: (sourceData: any[], targetData: any[]) => void;
    initialSelectedIds?: string[]; // Prop for initial selected IDs
}

interface TestItem {
    key: string;
    code: string;
    title: string;
    selected: boolean;
}

const TestServiceTransfer: React.FC<TransferComponentProps> = ({ onDataChange, initialSelectedIds = [] }) => {
    const [sourceData, setSourceData] = useState<TestItem[]>([]);
    const [targetData, setTargetData] = useState<TestItem[]>([]);
    const [searchSourceCode, setSearchSourceCode] = useState('');
    const [searchSourceTitle, setSearchSourceTitle] = useState('');
    const [searchTargetCode, setSearchTargetCode] = useState('');
    const [searchTargetTitle, setSearchTargetTitle] = useState('');
    const [rows, setRows] = useState(50); // Increased to load more items
    const [page, setPage] = useState(1);
    const [allTestIndices, setAllTestIndices] = useState<TestItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [initialDataLoaded, setInitialDataLoaded] = useState(false);

    // Fetch all test indices
    useEffect(() => {
        const fetchData = async () => {
            try {
                setIsLoading(true);
                const result = await GetTestIndexList(page, rows);
                if (result.success) {
                    const data = result.data.map((item: any) => ({
                        key: item._id,
                        code: item.test_index_code || '',
                        title: item.index_name,
                        selected: false
                    }));
                    setAllTestIndices(data);
                }
            } catch (error) {
                console.error('Fetch error:', error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [page, rows]);

    // Handle initial selected IDs when they're available and test indices are loaded
    useEffect(() => {
        if (!isLoading && allTestIndices.length > 0) {
            if (initialSelectedIds.length > 0) {
                const selectedItems: TestItem[] = [];
                const remainingItems: TestItem[] = [];

                // Process all test indices
                allTestIndices.forEach(item => {
                    if (initialSelectedIds.includes(item.key)) {
                        selectedItems.push({ ...item, selected: false });
                    } else {
                        remainingItems.push({ ...item, selected: false });
                    }
                });

                // If there are initial selections but they're not in our loaded data,
                // we need to fetch them specifically
                if (selectedItems.length < initialSelectedIds.length) {
                    const missingIds = initialSelectedIds.filter(id =>
                        !selectedItems.some(item => item.key === id)
                    );

                    if (missingIds.length > 0) {
                        // Fetch the missing test indices by their IDs using api instance
                        const fetchMissingIndices = async () => {
                            try {
                                const promises = missingIds.map(id =>
                                    api.get(`/test-indices/${id}`).then(res => res.data)
                                );

                                const results = await Promise.all(promises);

                                const additionalSelectedItems = results
                                    .filter(result => result.success)
                                    .map(result => ({
                                        key: result.data._id,
                                        code: result.data.test_index_code || '',
                                        title: result.data.index_name,
                                        selected: false
                                    }));

                                setTargetData([...selectedItems, ...additionalSelectedItems]);
                                setSourceData(remainingItems);
                            } catch (error) {
                                console.error('Error fetching missing test indices:', error);
                                setTargetData(selectedItems);
                                setSourceData(remainingItems);
                            }
                        };

                        fetchMissingIndices();
                    } else {
                        setTargetData(selectedItems);
                        setSourceData(remainingItems);
                    }
                } else {
                    setTargetData(selectedItems);
                    setSourceData(remainingItems);
                }
            } else {
                // If no initial selections, all items go to source
                setSourceData(allTestIndices);
            }
        }
    }, [isLoading, allTestIndices, initialSelectedIds]);

    // Notify parent component when data changes
    useEffect(() => {
        onDataChange(sourceData, targetData);
    }, [sourceData, targetData, onDataChange]);

    const handleTransfer = (isToTarget: boolean) => {
        if (isToTarget) {
            const selectedItems = sourceData.filter((item) => item.selected);
            const updatedSelectedItems = selectedItems.map(item => ({ ...item, selected: false }));
            setTargetData([...targetData, ...updatedSelectedItems]);
            setSourceData(sourceData.filter((item) => !item.selected));
        } else {
            const selectedItems = targetData.filter((item) => item.selected);
            const updatedSelectedItems = selectedItems.map(item => ({ ...item, selected: false }));
            setSourceData([...sourceData, ...updatedSelectedItems]);
            setTargetData(targetData.filter((item) => !item.selected));
        }
    };

    const handleSelectAll = (list: TestItem[], setList: React.Dispatch<React.SetStateAction<TestItem[]>>, checked: boolean) => {
        setList(list.map((item) => ({ ...item, selected: checked })));
    };

    const handleCheckboxChange = (list: TestItem[], setList: React.Dispatch<React.SetStateAction<TestItem[]>>, key: string, checked: boolean) => {
        setList(list.map((item) => (item.key === key ? { ...item, selected: checked } : item)));
    };

    const filteredSourceData = sourceData.filter((item) =>
        item.code.toLowerCase().includes(searchSourceCode.toLowerCase()) &&
        item.title.toLowerCase().includes(searchSourceTitle.toLowerCase())
    );

    const filteredTargetData = targetData.filter((item) =>
        item.code.toLowerCase().includes(searchTargetCode.toLowerCase()) &&
        item.title.toLowerCase().includes(searchTargetTitle.toLowerCase())
    );

    const renderList = (data: TestItem[], setData: React.Dispatch<React.SetStateAction<TestItem[]>>, searchCode: string, setSearchCode: (value: string) => void, searchTitle: string, setSearchTitle: (value: string) => void, title: string) => (
        <div style={{ flex: 1 }}>
            <div style={{ backgroundColor: '#A2D2F8', padding: '10px', fontSize: '1rem', color: 'black', textAlign: 'center' }}>
                <span>{title}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                <InputText placeholder="Tìm kiếm mã" value={searchCode} onChange={(e) => setSearchCode(e.target.value)} className="w-full p-2" style={{ borderRadius: '0px' }} />
                <InputText placeholder="Tìm kiếm tên" value={searchTitle} onChange={(e) => setSearchTitle(e.target.value)} className="w-full p-2" style={{ borderRadius: '0px' }} />
            </div>

            <div style={{ border: '1px solid #e0e0e0' }}>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: '40px 1fr 1fr',
                        backgroundColor: '#f3f4f6',
                        padding: '8px',
                        borderBottom: '1px solid #e0e0e0'
                    }}
                >
                    <div></div>
                    <div style={{ fontWeight: 'bold' }}>Mã chỉ số</div>
                    <div style={{ fontWeight: 'bold' }}>Tên chỉ số</div>
                </div>
                <div style={{ minHeight: '160px', maxHeight: '160px', overflowY: 'auto' }}>
                    {data.map((item) => (
                        <div
                            key={item.key}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '40px 1fr 1fr',
                                padding: '8px',
                                borderBottom: '1px solid #e0e0e0',
                                alignItems: 'center'
                            }}
                        >
                            <div>
                                <Checkbox
                                    pt={{
                                        root: { className: 'custom-checkbox' },
                                        input: {
                                            className: 'custom-checkbox-input',
                                            style: {
                                                backgroundColor: item.selected ? '#007bff' : 'transparent',
                                                borderColor: '#007bff'
                                            }
                                        }
                                    }}
                                    checked={item.selected}
                                    onChange={(e: CheckboxChangeEvent) => handleCheckboxChange(data, setData, item.key, e.checked ?? false)}
                                />
                            </div>
                            <div>{item.code}</div>
                            <div>{item.title}</div>
                        </div>
                    ))}
                </div>
                <div className="flex align-items-center gap-2" style={{ marginLeft: '10px', marginTop: '8px', marginBottom: '8px' }}>
                    <Checkbox
                        pt={{
                            root: { className: 'custom-checkbox' },
                            input: {
                                className: 'custom-checkbox-input',
                                style: {
                                    backgroundColor: data.length > 0 && data.every((item) => item.selected) ? '#007bff' : 'transparent',
                                    borderColor: '#007bff'
                                }
                            }
                        }}
                        onChange={(e: CheckboxChangeEvent) => handleSelectAll(data, setData, e.checked ?? false)}
                        checked={data.length > 0 && data.every((item) => item.selected)}
                    />
                    <label className="text-sm">Tất cả</label>
                </div>
            </div>
        </div>
    );

    if (isLoading) {
        return <div>Đang tải dữ liệu...</div>;
    }

    return (
        <div className="flex gap-4" style={{ borderRadius: '8px', width: '100%', color: '#4b5563' }}>
            {renderList(filteredSourceData, setSourceData, searchSourceCode, setSearchSourceCode, searchSourceTitle, setSearchSourceTitle, 'Chỉ số xét nghiệm')}

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '8px' }}>
                <Button style={{ backgroundColor: '#007bff', outlineColor: '#007bff' }} onClick={() => handleTransfer(true)}>
                    →
                </Button>
                <Button severity="secondary" onClick={() => handleTransfer(false)}>
                    ←
                </Button>
            </div>

            {renderList(filteredTargetData, setTargetData, searchTargetCode, setSearchTargetCode, searchTargetTitle, setSearchTargetTitle, 'Chỉ số xét nghiệm được chọn')}
        </div>
    );
};

export default TestServiceTransfer;