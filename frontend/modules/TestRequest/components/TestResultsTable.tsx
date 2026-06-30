import React, { useState, useEffect, useCallback } from 'react';
import { Checkbox } from 'primereact/checkbox';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';
import { FormattedTestResult, LabIndicatorUpdatePayload, TestDetailsResponse } from '../types/types';
import { api } from '@/modules/admin/api/api';
import ExpandTable, { ColumnConfig } from '@/layout/components/ExpandTable';

interface TestResultsTableProps {
    testResults: FormattedTestResult[];
    editMode: boolean;
    setEditMode: (value: boolean) => void;
    onSave: (updatedResults: FormattedTestResult[]) => Promise<void>;
    onApproveAll: () => Promise<void>;
    hasNullTestResultId: boolean;
    submitting: boolean;
    selectedOrder: any;
    selectedSampleId: string;
    fetchTestDetails: (testId: string, sampleId: string) => Promise<void>;
    refreshOrdersList: () => Promise<void>;
    invalidDeletionIds: Set<string>;
}

const TestResultsTable: React.FC<TestResultsTableProps> = ({
    testResults,
    editMode,
    setEditMode,
    onSave,
    onApproveAll,
    hasNullTestResultId,
    submitting: parentSubmitting,
    selectedOrder,
    selectedSampleId,
    fetchTestDetails,
    refreshOrdersList,
    invalidDeletionIds
}) => {
    // Remove expandedRows state as it's now handled by ExpandTable
    const [tempTestResults, setTempTestResults] = useState<FormattedTestResult[]>(testResults);
    const [approvingIndicators, setApprovingIndicators] = useState<Record<string, boolean>>({});
    const [approvingGroups, setApprovingGroups] = useState<Record<string, boolean>>({});
    const [groupApprovalStatus, setGroupApprovalStatus] = useState<Record<string, boolean>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const toast = React.useRef<Toast>(null);

    // Check if all indicators are approved
    const allIndicatorsApproved = tempTestResults.every(result => result.approved);

    useEffect(() => {
        setTempTestResults(testResults);

        // Calculate group approval status
        const newGroupApprovalStatus: Record<string, boolean> = {};
        const groupIndicators: Record<string, FormattedTestResult[]> = {};

        // Group indicators by their group name
        testResults.forEach(result => {
            if (!groupIndicators[result.group]) {
                groupIndicators[result.group] = [];
            }
            groupIndicators[result.group].push(result);
        });

        // Check if all indicators in each group are approved
        Object.entries(groupIndicators).forEach(([group, indicators]) => {
            newGroupApprovalStatus[group] = indicators.every(indicator => indicator.approved);
        });

        setGroupApprovalStatus(newGroupApprovalStatus);
    }, [testResults]);

    useEffect(() => {
        setIsSubmitting(parentSubmitting);
    }, [parentSubmitting]);

    const isOutsideReferenceRange = (value: string, range: string): boolean => {
        if (!value || !range || range === 'N/A') return false;
        const numericValue = parseFloat(value);
        if (isNaN(numericValue)) return false;

        if (range.includes('-')) {
            const [minStr, maxStr] = range.split('-');
            const min = parseFloat(minStr);
            const max = parseFloat(maxStr);
            return numericValue < min || numericValue > max;
        } else if (range.startsWith('<')) {
            const max = parseFloat(range.substring(1));
            return numericValue >= max;
        } else if (range.startsWith('>')) {
            const min = parseFloat(range.substring(1));
            return numericValue <= min;
        }

        return false;
    };

    const handleValueChange = (name: string, newValue: string): void => {
        setTempTestResults(prevResults =>
            prevResults.map(result =>
                result.name === name ? { ...result, value: newValue } : result
            )
        );
    };

    const handleApprovalChange = async (name: string, approved: boolean): Promise<void> => {
        const resultItem = tempTestResults.find(r => r.name === name);
        if (!resultItem) return;

        const updatedTempResults = tempTestResults.map(result =>
            result.name === name ? { ...result, approved } : result
        );
        setTempTestResults(updatedTempResults);

        if (!resultItem.test_result_id) {
            return;
        }

        try {
            setApprovingIndicators(prev => ({
                ...prev,
                [resultItem.lis_lab_indicator_id]: true
            }));

            await api.put(`/test-results/${resultItem.test_result_id}/update-lab-indicators`, [{
                lis_lab_indicator_id: resultItem.lis_lab_indicator_id,
                lab_indicator_value: resultItem.value,
                status: approved
            }]);

            const groupIndicators = updatedTempResults.filter(r => r.group === resultItem.group);
            const allApproved = groupIndicators.every(indicator => indicator.approved);
            setGroupApprovalStatus(prev => ({
                ...prev,
                [resultItem.group]: allApproved
            }));

            toast.current?.show({
                severity: 'success',
                summary: approved ? 'Đã duyệt' : 'Hủy duyệt',
                detail: `Chỉ số ${resultItem.lis_lab_indicator_id} đã được ${approved ? 'duyệt' : 'hủy duyệt'}`,
                life: 2000
            });
        } catch (error) {
            console.error('Error updating lab indicator:', error);
            setTempTestResults(prevResults =>
                prevResults.map(result =>
                    result.name === name ? { ...result, approved: !approved } : result
                )
            );
            toast.current?.show({
                severity: 'error',
                summary: 'Lỗi',
                detail: `Không thể ${approved ? 'duyệt' : 'hủy duyệt'} chỉ số ${resultItem.lis_lab_indicator_id}`,
                life: 3000
            });
        } finally {
            setApprovingIndicators(prev => ({
                ...prev,
                [resultItem.lis_lab_indicator_id]: false
            }));
        }
    };

    const handleGroupApprovalChange = async (group: string, approved: boolean): Promise<void> => {
        setGroupApprovalStatus(prev => ({ ...prev, [group]: approved }));
        const updatedTempResults = tempTestResults.map(item =>
            item.group === group ? { ...item, approved } : item
        );
        setTempTestResults(updatedTempResults);

        try {
            setApprovingGroups(prev => ({ ...prev, [group]: true }));

            const itemsInGroup = updatedTempResults.filter(item => item.group === group);
            const resultsByTestId: Record<string, Map<string, LabIndicatorUpdatePayload>> = {};

            itemsInGroup.forEach(item => {
                if (!item.test_result_id) return;

                if (!resultsByTestId[item.test_result_id]) {
                    resultsByTestId[item.test_result_id] = new Map();
                }

                if (!resultsByTestId[item.test_result_id].has(item.lis_lab_indicator_id)) {
                    resultsByTestId[item.test_result_id].set(item.lis_lab_indicator_id, {
                        lis_lab_indicator_id: item.lis_lab_indicator_id,
                        lab_indicator_value: item.value,
                        status: approved
                    });
                }
            });

            const apiCalls = Object.entries(resultsByTestId).map(([id, indicatorsMap]) => {
                if (!id || indicatorsMap.size === 0) return Promise.resolve();
                return api.put(
                    `/test-results/${id}/update-lab-indicators`,
                    Array.from(indicatorsMap.values())
                );
            });

            if (apiCalls.length > 0) {
                await Promise.all(apiCalls.filter(p => p !== Promise.resolve()));
            }

            toast.current?.show({
                severity: 'success',
                summary: approved ? 'Duyệt thành công' : 'Hủy duyệt thành công',
                detail: `Tất cả chỉ số trong nhóm "${group}" đã được ${approved ? 'duyệt' : 'hủy duyệt'}`,
                life: 3000
            });
        } catch (error) {
            console.error(`Error ${approved ? 'approving' : 'unapproving'} group:`, error);
            setGroupApprovalStatus(prev => ({ ...prev, [group]: !approved }));
            setTempTestResults(tempTestResults);

            toast.current?.show({
                severity: 'error',
                summary: 'Lỗi',
                detail: `Không thể ${approved ? 'duyệt' : 'hủy duyệt'} nhóm "${group}". Vui lòng thử lại.`,
                life: 3000
            });
        } finally {
            setApprovingGroups(prev => ({ ...prev, [group]: false }));
        }
    };

    const handleApproveAllWrapper = async () => {
        setIsSubmitting(true);
        try {
            const updatedTempResults = tempTestResults.map(result => ({
                ...result,
                approved: true
            }));
            setTempTestResults(updatedTempResults);

            const allGroups = [...new Set(updatedTempResults.map(result => result.group))];
            const newGroupApprovalStatus: Record<string, boolean> = {};
            allGroups.forEach(group => {
                newGroupApprovalStatus[group] = true;
            });
            setGroupApprovalStatus(newGroupApprovalStatus);

            await onApproveAll();
        } catch (error) {
            setTempTestResults(testResults);
            setGroupApprovalStatus(groupApprovalStatus);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSaveWrapper = async () => {
        setIsSubmitting(true);
        try {
            await onSave(tempTestResults);
        } catch (error) {
        } finally {
            setIsSubmitting(false);
        }
    };

    const resultValueTemplate = (rowData: FormattedTestResult): JSX.Element => {
        const isAbnormal = isOutsideReferenceRange(rowData.value, rowData.range);
        const displayValue = rowData.value === null ? '' : rowData.value;
        const isInvalidDeletion = invalidDeletionIds.has(rowData.lis_lab_indicator_id);

        if (editMode || !rowData.test_result_id) {
            return (
                <div
                    className="p-tooltip-target"
                    data-pr-tooltip={rowData.approved ? "Chỉ số này đã được duyệt" : (isInvalidDeletion ? "Giá trị đã bị xóa không hợp lệ" : "")}
                    data-pr-position="right"
                    data-pr-at="right top"
                    data-pr-my="left+5 bottom-5"
                >
                    <input
                        type="text"
                        value={displayValue}
                        onChange={(e) => handleValueChange(rowData.name, e.target.value)}
                        disabled={rowData.approved}
                        className="w-full h-full"
                        style={{
                            width: '100%',
                            height: '100%',
                            padding: '0.5rem',
                            boxSizing: 'border-box',
                            margin: '0',
                            border: isInvalidDeletion ? '2px solid red' : 'none',
                            outline: 'none',
                            background: rowData.approved ? '#f0f0f0' : 'transparent',
                            fontWeight: 'bold',
                            fontSize: '1em',
                            color: isAbnormal ? '#dc2626' : 'inherit',
                            textAlign: 'center',
                            cursor: rowData.approved ? 'not-allowed' : 'default'
                        }}
                    />
                </div>
            );
        }

        return (
            <div
                className="p-tooltip-target"
                data-pr-tooltip={rowData.approved ? "Chỉ số đã được duyệt, không thể sửa" : ""}
                data-pr-position="top"
                data-pr-at="center"
                data-pr-my="center"
            >
                <span
                    style={{
                        padding: '0.5rem',
                        display: 'block',
                        color: isAbnormal ? '#dc2626' : 'inherit',
                        fontWeight: isAbnormal ? 'bold' : 'normal',
                        textAlign: 'center',
                        backgroundColor: rowData.approved ? '#f0f0f0' : 'transparent',
                        cursor: rowData.approved ? 'not-allowed' : 'default'
                    }}
                >
                    {displayValue}
                </span>
            </div>
        );
    };

    const headerTemplate = (data: { group: string }): JSX.Element => {
        const isLoading = approvingGroups[data.group] || false;
        const isApproved = groupApprovalStatus[data.group] || false;
        const hasUnapprovedItemInGroup = tempTestResults.some(item => item.group === data.group && !item.approved);

        return (
            <div className="flex items-center justify-content-between">
                <span className="vertical-align-middle font-bold">{data.group}</span>
                {!editMode && (
                    <div className="flex items-center">
                        {isLoading ? (
                            <i className="pi pi-spin pi-spinner text-blue-500" style={{ fontSize: '1.2rem' }}></i>
                        ) : (
                            <Checkbox
                                checked={isApproved}
                                onChange={() => handleGroupApprovalChange(data.group, !isApproved)}
                                disabled={!hasUnapprovedItemInGroup}
                            />
                        )}
                    </div>
                )}
            </div>
        );
    };

    const approvalTemplate = (rowData: FormattedTestResult): JSX.Element => {
        const isLoading = approvingIndicators[rowData.lis_lab_indicator_id] || false;

        return (
            <div className="flex items-center justify-content-center w-full h-full">
                {isLoading ? (
                    <i className="pi pi-spin pi-spinner text-blue-500" style={{ fontSize: '1.2rem' }}></i>
                ) : (
                    <Checkbox
                        checked={rowData.approved}
                        onChange={() => handleApprovalChange(rowData.name, !rowData.approved)}
                        disabled={editMode}
                    />
                )}
            </div>
        );
    };

    const columnWidths = {
        name: '20%',
        value: '25%',
        range: '25%',
        unit: '15%',
        approval: '15%'
    };

    const toggleEditMode = () => {
        if (editMode) {
            setTempTestResults(testResults);
            setEditMode(false);
        } else {
            setEditMode(true);
        }
    };

    const columns: ColumnConfig[] = [
        {
            field: 'name',
            header: 'Chỉ số',
            sortable: true,
            headerStyle: {
                textAlign: 'center',
                verticalAlign: 'middle',
                border: '1px solid black',
                width: columnWidths.name
            },
            bodyStyle: {
                border: '1px solid black',
                textAlign: 'center',
                padding: '0.5rem'
            },
            style: { width: columnWidths.name }
        },
        {
            field: 'value',
            header: 'Kết quả xét nghiệm',
            sortable: true,
            headerStyle: {
                textAlign: 'center',
                verticalAlign: 'middle',
                backgroundColor: '#C8E6C9',
                border: '1px solid black',
                width: columnWidths.value
            },
            bodyStyle: {
                border: '1px solid black',
                background: editMode ? '#f5f5f5' : '#C8E6C9',
                padding: '0',
                fontWeight: editMode ? 'bold' : 'normal',
                textAlign: 'center'
            },
            bodyTemplate: resultValueTemplate,
            style: { width: columnWidths.value }
        },
        {
            field: 'range',
            header: 'Trị số tham chiếu',
            headerStyle: {
                textAlign: 'center',
                verticalAlign: 'middle',
                border: '1px solid black',
                width: columnWidths.range
            },
            bodyStyle: {
                border: '1px solid black',
                padding: '0.5rem',
                textAlign: 'center'
            },
            style: { width: columnWidths.range }
        },
        {
            field: 'unit',
            header: 'Đơn vị',
            headerStyle: {
                textAlign: 'center',
                verticalAlign: 'middle',
                border: '1px solid black',
                width: columnWidths.unit
            },
            bodyStyle: {
                border: '1px solid black',
                padding: '0.5rem',
                textAlign: 'center'
            },
            style: { width: columnWidths.unit }
        },
        {
            field: 'approval',
            header: 'Duyệt',
            headerStyle: {
                textAlign: 'center',
                verticalAlign: 'middle',
                border: '1px solid black',
                width: columnWidths.approval
            },
            bodyStyle: {
                border: '1px solid black',
                padding: '0.5rem',
                textAlign: 'center'
            },
            bodyTemplate: approvalTemplate,
            style: { width: columnWidths.approval }
        }
    ];

    const renderActions = () => (
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '1rem' }}>
            {!hasNullTestResultId && (
                <div className="p-tooltip-target" data-pr-tooltip={editMode ? "Hủy bỏ thay đổi" : (allIndicatorsApproved ? "Tất cả chỉ số đã được duyệt, không thể sửa" : "Chỉnh sửa kết quả")}>
                    <Button
                        label={editMode ? "Hủy" : "Sửa"}
                        icon={editMode ? "pi pi-times" : "pi pi-pencil"}
                        className={`p-button-outlined ${editMode ? "p-button-danger" : "p-button-secondary"} mr-2`}
                        onClick={toggleEditMode}
                        disabled={isSubmitting || (!editMode && allIndicatorsApproved)}
                    />
                </div>
            )}

            {(editMode || hasNullTestResultId) && (
                <Button
                    label="Lưu"
                    icon="pi pi-save"
                    className="p-button-outlined p-button-primary mr-2"
                    onClick={handleSaveWrapper}
                    loading={isSubmitting}
                />
            )}

            {!hasNullTestResultId && !editMode && (
                <div className="p-tooltip-target" data-pr-tooltip={allIndicatorsApproved ? "Tất cả chỉ số đã được duyệt" : "Duyệt tất cả chỉ số chưa được duyệt"}>
                    <Button
                        label="Duyệt tất cả"
                        icon="pi pi-check"
                        className="p-button-outlined p-button-success"
                        onClick={handleApproveAllWrapper}
                        loading={isSubmitting}
                        disabled={allIndicatorsApproved}
                    />
                </div>
            )}
        </div>
    );

    return (
        <>
            <Toast ref={toast} />
            <ExpandTable
                data={tempTestResults}
                columns={columns}
                groupField="group"
                headerTemplate={headerTemplate}
                sortField="group"
                sortOrder={1}
                tableStyle={{ minWidth: '50rem' }}
                loading={isSubmitting}
                renderActions={renderActions}
            />
        </>
    );
};

export default TestResultsTable; 