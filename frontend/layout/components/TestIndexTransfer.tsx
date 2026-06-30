import React, { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';

import { useQuery } from '@tanstack/react-query';

import { Button } from 'primereact/button';
import { Checkbox, CheckboxChangeEvent } from 'primereact/checkbox';
import { InputText } from 'primereact/inputtext';

import { GetTestLists } from '@/app/api/TestListApi';
import { queryKeys } from '@/config/queryKeys';

interface TransferComponentProps {
    onDataChange: (sourceData: any[], targetData: any[]) => void;
}

export interface TestIndexTransferRef {
    updateSelectedTests: (testCodes: string[]) => void;
    resetSelections: () => void;
}

interface TestListItem {
    key: string;
    code: string; // test_list_code
    title: string;
    selected: boolean;
}

const TestIndexTransfer = forwardRef<TestIndexTransferRef, TransferComponentProps>(({ onDataChange }, ref) => {
    const [sourceData, setSourceData] = useState<TestListItem[]>([]);
    const [targetData, setTargetData] = useState<TestListItem[]>([]);
    const [searchSource, setSearchSource] = useState('');
    const [searchTarget, setSearchTarget] = useState('');
    const [rows, setRows] = useState(10);
    const [page, setPage] = useState(1);

    // Source list is fetched once via TanStack Query (replaces the previous
    // manual useEffect + GetTestLists). `allLoadedTests` is the full fetched set
    // — read-only, used by updateSelectedTests to resolve pre-selected tests by
    // code; the editable `sourceData` is seeded from it once below.
    const { data: allLoadedTests = [] } = useQuery<TestListItem[]>({
        queryKey: queryKeys.testLists.list({ page, rows, status: true }),
        queryFn: async () => {
            const result = await GetTestLists(page, rows, true);
            if (!result.success) return [];
            return result.data.map((item: any) => ({
                key: item._id,
                code: item.test_list_code,
                title: item.test_list_name,
                selected: false
            }));
        }
    });
    const seededRef = useRef(false);

    useImperativeHandle(ref, () => ({
        updateSelectedTests: (testListCodes: string[]) => {
            if (!testListCodes || testListCodes.length === 0) return;

            console.log('Updating test lists with codes:', testListCodes);

            // First, try to find tests in already loaded source data by test_list_code
            const testsToMove: TestListItem[] = [];
            const remainingSourceData = [...sourceData];

            // Find and collect tests to move
            for (let i = remainingSourceData.length - 1; i >= 0; i--) {
                const item = remainingSourceData[i];
                if (testListCodes.includes(item.code)) {
                    testsToMove.push({ ...item, selected: false });
                    remainingSourceData.splice(i, 1);
                }
            }

            if (testsToMove.length > 0) {
                console.log('Moving tests to target:', testsToMove);
                setSourceData(remainingSourceData);
                setTargetData(prev => [...prev, ...testsToMove]);
            }

            // If not all test codes were found, we might need to fetch them
            const foundCodes = testsToMove.map(item => item.code);
            const missingCodes = testListCodes.filter(code =>
                !foundCodes.includes(code) &&
                !targetData.some(item => item.code === code)
            );

            if (missingCodes.length > 0) {
                console.log('Missing test list codes, will attempt to find in all loaded data:', missingCodes);

                // Check if we can find the missing codes in our allLoadedTests array
                const additionalTestsToMove: TestListItem[] = [];

                for (const code of missingCodes) {
                    const foundTest = allLoadedTests.find((test: TestListItem) => test.code === code);
                    if (foundTest && !targetData.some(item => item.code === code)) {
                        additionalTestsToMove.push({ ...foundTest, selected: false });
                    }
                }

                if (additionalTestsToMove.length > 0) {
                    console.log('Found additional tests in all loaded data:', additionalTestsToMove);
                    setTargetData(prev => [...prev, ...additionalTestsToMove]);

                    // Remove these from source if they exist there
                    const codesToRemove = additionalTestsToMove.map(item => item.code);
                    setSourceData(prev => prev.filter(item => !codesToRemove.includes(item.code)));
                }

                // If we still have missing codes, log them
                const stillMissingCodes = missingCodes.filter(code =>
                    !additionalTestsToMove.some(item => item.code === code)
                );

                if (stillMissingCodes.length > 0) {
                    console.log('Still missing test list codes, might need to fetch them:', stillMissingCodes);
                    // Future enhancement: Implement API call to fetch missing tests by code
                }
            }
        },
        resetSelections: () => {
            // Move all target data back to source
            const allTests = [...sourceData, ...targetData].map(item => ({ ...item, selected: false }));
            setSourceData(allTests);
            setTargetData([]);

            // Clear search filters
            setSearchSource('');
            setSearchTarget('');
        }
    }));

    // Seed the editable source list once, the first time the fetch resolves.
    // After that the user transfers items between source/target locally, so we
    // must NOT re-seed (a cache refetch would clobber an in-progress selection).
    useEffect(() => {
        if (!seededRef.current && allLoadedTests.length > 0) {
            seededRef.current = true;
            setSourceData(allLoadedTests.map((item: TestListItem) => ({ ...item })));
        }
    }, [allLoadedTests]);

    useEffect(() => {
        onDataChange(sourceData, targetData);
    }, [sourceData, targetData, onDataChange]);

    const handleTransfer = (isToTarget: boolean) => {
        if (isToTarget) {
            const selectedItems = sourceData.filter((item) => item.selected);
            setTargetData([...targetData, ...selectedItems]);
            setSourceData(sourceData.filter((item) => !item.selected));
        } else {
            const selectedItems = targetData.filter((item) => item.selected);
            setSourceData([...sourceData, ...selectedItems]);
            setTargetData(targetData.filter((item) => !item.selected));
        }
    };

    const handleSelectAll = (list: TestListItem[], setList: React.Dispatch<React.SetStateAction<TestListItem[]>>, checked: boolean) => {
        setList(list.map((item) => ({ ...item, selected: checked })));
    };

    const handleCheckboxChange = (list: TestListItem[], setList: React.Dispatch<React.SetStateAction<TestListItem[]>>, key: string, checked: boolean) => {
        setList(list.map((item) => (item.key === key ? { ...item, selected: checked } : item)));
    };

    const filteredSourceData = sourceData.filter((item) => item.title.toLowerCase().includes(searchSource.toLowerCase()));
    const filteredTargetData = targetData.filter((item) => item.title.toLowerCase().includes(searchTarget.toLowerCase()));

    const checkboxPt = {
        root: { className: 'custom-checkbox' },
        input: {
            style: {
                backgroundColor: 'transparent',
                borderColor: '#007bff',
                '&.p-checkbox-checked': {
                    backgroundColor: '#007bff',
                    borderColor: '#007bff'
                }
            }
        }
    };

    return (
        <div className="flex gap-4" style={{ width: '100%', color: '#4b5563', position: 'relative' }}>
            <div className="card" style={{ minHeight: 270, height: '100%', flex: 1, borderRadius: '0px', padding: '0px' }}>
                <div style={{ backgroundColor: '#A2D2F8', padding: '10px', fontSize: '1rem', color: 'black', textAlign: 'center' }}>
                    <span>Dịch vụ xét nghiệm</span>
                </div>
                <div className="p-input-icon-right w-full">
                    <i className="pi pi-search" style={{ right: '10px', color: '#6c757d' }} />
                    <InputText placeholder="Nhập mã, tên dịch vụ xét nghiệm" value={searchSource} onChange={(e) => setSearchSource(e.target.value)} className="w-full p-2" style={{ borderRadius: '0px', paddingRight: '2.5rem' }} />
                </div>

                <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 210, minHeight: 160, overflowY: 'auto', border: '1px solid #e0e0e0', borderRadius: '0px' }}>
                    {filteredSourceData.map((item) => (
                        <li key={item.key} style={{ display: 'flex', alignItems: 'center', padding: '4px 8px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', marginRight: '8px' }}>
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
                                    onChange={(e: CheckboxChangeEvent) => handleCheckboxChange(sourceData, setSourceData, item.key, e.checked ?? false)}
                                />
                            </span>
                            <span style={{ flex: 1, fontFamily: 'Inter var, sans-serif', fontSize: '14px', color: '#4b5563' }}>
                                {item.title}
                            </span>
                        </li>
                    ))}
                </ul>
                <div className="flex align-items-center gap-2" style={{ marginLeft: '16px', marginTop: '8px', marginBottom: '8px' }}>
                    <Checkbox
                        pt={{
                            root: { className: 'custom-checkbox' },
                            input: {
                                className: 'custom-checkbox-input',
                                style: {
                                    backgroundColor: filteredSourceData.length > 0 && filteredSourceData.every((item) => item.selected) ? '#007bff' : 'transparent',
                                    borderColor: '#007bff'
                                }
                            }
                        }}
                        onChange={(e: CheckboxChangeEvent) => handleSelectAll(sourceData, setSourceData, e.checked ?? false)}
                        checked={sourceData.length > 0 && sourceData.every((item) => item.selected)}
                    />
                    <label className="text-sm">Tất cả</label>
                </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '16px' }}>
                <Button style={{ background: '#007bff', borderColor: '#007bff' }} onClick={() => handleTransfer(true)}>
                    →
                </Button>
                <Button severity="secondary" onClick={() => handleTransfer(false)}>
                    ←
                </Button>
            </div>

            <div className="card" style={{ minHeight: 270, maxHeight: 270, flex: 1, borderRadius: '0px', padding: '0px' }}>
                <div style={{ backgroundColor: '#A2D2F8', padding: '10px', fontSize: '1rem', color: 'black', textAlign: 'center' }}>
                    <span>Dịch vụ được chọn</span>
                </div>
                <div className="p-input-icon-right w-full">
                    <i className="pi pi-search" style={{ right: '10px', color: '#6c757d' }} />
                    <InputText placeholder="Nhập mã, tên dịch vụ xét nghiệm" value={searchTarget} onChange={(e) => setSearchTarget(e.target.value)} className="w-full p-2" style={{ borderRadius: '0px', paddingRight: '2.5rem' }} />
                </div>

                <ul style={{ listStyle: 'none', margin: 0, padding: 0, minHeight: 160, maxHeight: 210, overflowY: 'auto', border: '1px solid #e0e0e0', borderRadius: '0px' }}>
                    {filteredTargetData.map((item) => (
                        <li key={item.key} style={{ display: 'flex', alignItems: 'center', padding: '4px 8px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', marginRight: '8px' }}>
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
                                    onChange={(e: CheckboxChangeEvent) => handleCheckboxChange(targetData, setTargetData, item.key, e.checked ?? false)}
                                />
                            </span>
                            <span style={{ flex: 1, fontSize: '16px' }}>
                                {item.title}
                            </span>
                        </li>
                    ))}
                </ul>
                <div className="flex align-items-center gap-2 ml-4" style={{ marginLeft: '16px', marginTop: '8px' }}>
                    <Checkbox
                        pt={{
                            root: { className: 'custom-checkbox' },
                            input: {
                                className: 'custom-checkbox-input',
                                style: {
                                    backgroundColor: filteredTargetData.length > 0 && filteredTargetData.every((item) => item.selected) ? '#007bff' : 'transparent',
                                    borderColor: '#007bff'
                                }
                            }
                        }}
                        onChange={(e: CheckboxChangeEvent) => handleSelectAll(targetData, setTargetData, e.checked ?? false)}
                        checked={targetData.length > 0 && targetData.every((item) => item.selected)}
                    />
                    <label className="text-sm">Tất cả</label>
                </div>
            </div>
        </div>
    );
});

TestIndexTransfer.displayName = 'TestIndexTransfer';

export default TestIndexTransfer;
