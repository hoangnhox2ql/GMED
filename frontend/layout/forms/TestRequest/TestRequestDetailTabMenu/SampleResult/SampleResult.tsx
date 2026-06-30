import React, { useState, useEffect } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { FilterMatchMode } from 'primereact/api';
import { Tag } from 'primereact/tag';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';
import 'primeflex/primeflex.css';

interface NormalValues {
    man: string;
    woman: string;
    baby: string;
}

interface Result {
    lis_lab_indicator_id: string;
    lab_indicator_value?: string | null;
    normal_values: NormalValues;
    unit: string;
}

interface TestResult {
    test_list_name: string;
    sample_code: string;
    sample_type: string;
    test_result_id: string | null;
    status_logs: string[];
    created_at: string | null;
    updated_at: string | null;
    results: Result[];
}

interface SampleResultProps {
    testResults?: TestResult[];
}

const SampleResult: React.FC<SampleResultProps> = ({ testResults = [] }) => {
    const [tests, setTests] = useState<TestResult[]>([]);
    const [expandedRows, setExpandedRows] = useState<any>(null);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        if (testResults && testResults.length > 0) {
            setTests(testResults);
            setLoading(false);
            return;
        }
        
        // Set loading to false if there's no data to load
        setLoading(false);
    }, [testResults]);

    const formatDate = (dateString: string | null) => {
        if (!dateString) return 'N/A';
        
        try {
            const date = new Date(dateString);
            return date.toLocaleString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch (error) {
            return 'Invalid date';
        }
    };

    const getLatestStatus = (statusLogs: string[]) => {
        if (!statusLogs || statusLogs.length === 0) return '';
        
        // Status logs format: "status_code - datetime - user"
        const latestLog = statusLogs[statusLogs.length - 1];
        const statusCode = latestLog.split(' - ')[0];
        
        switch (statusCode) {
            case '1':
                return 'Chờ xử lý';
            case '2':
                return 'Đang xử lý';
            case '3':
                return 'Hoàn thành';
            default:
                return 'Không xác định';
        }
    };

    const statusBodyTemplate = (rowData: TestResult) => {
        const status = getLatestStatus(rowData.status_logs);
        const getSeverity = (status: string) => {
            switch (status) {
                case 'Hoàn thành':
                    return 'success';
                case 'Đang xử lý':
                    return 'warning';
                case 'Chờ xử lý':
                    return 'info';
                default:
                    return null;
            }
        };

        return <Tag value={status} severity={getSeverity(status)} />;
    };

    const dateBodyTemplate = (rowData: TestResult) => {
        return formatDate(rowData.created_at);
    };

    // Check if value is outside normal range
    const isAbnormal = (value: string | null | undefined, normalValues: NormalValues) => {
        if (!value) return false;

        // For simplicity, using man's reference range
        const range = normalValues.man;
        
        if (range.includes('<') || range.includes('>')) {
            // Handle ranges with < or >
            const numValue = parseFloat(value);
            if (isNaN(numValue)) return false;
            
            if (range.startsWith('<')) {
                const limit = parseFloat(range.substring(1));
                return numValue >= limit;
            } else if (range.startsWith('>')) {
                const limit = parseFloat(range.substring(1));
                return numValue <= limit;
            }
        } else if (range.includes('-')) {
            // Handle ranges with min-max format
            const numValue = parseFloat(value);
            if (isNaN(numValue)) return false;
            
            const [min, max] = range.split('-').map(v => {
                // Extract just the numeric part, removing units
                const numMatch = v.match(/[\d,.]+/);
                return numMatch ? parseFloat(numMatch[0].replace(',', '')) : NaN;
            });
            
            if (!isNaN(min) && !isNaN(max)) {
                return numValue < min || numValue > max;
            }
        }
        
        return false;
    };

    const resultBodyTemplate = (rowData: Result) => {
        if (!rowData.lab_indicator_value) {
            return <span>Chưa có kết quả</span>;
        }
        
        const abnormal = isAbnormal(rowData.lab_indicator_value, rowData.normal_values);
        
        if (abnormal) {
            return <span className="font-bold text-red-500">{rowData.lab_indicator_value}</span>;
        }
        return <span>{rowData.lab_indicator_value}</span>;
    };

    const normalRangeBodyTemplate = (rowData: Result) => {
        // For simplicity, showing all reference ranges
        return (
            <div>
                <div><strong>Nam:</strong> {rowData.normal_values.man}</div>
                <div><strong>Nữ:</strong> {rowData.normal_values.woman}</div>
                <div><strong>Trẻ em:</strong> {rowData.normal_values.baby}</div>
            </div>
        );
    };

    const allowExpansion = (rowData: TestResult) => {
        return !!(rowData.results && rowData.results.length > 0);
    };

    const rowExpansionTemplate = (data: TestResult) => {
        return (
            <div className="p-3" style={{ background: '#f8f9fa', borderTop: '1px solid #dee2e6' }}>
                <h5>Chi tiết kết quả xét nghiệm: {data.test_list_name}</h5>
                <DataTable
                    value={data.results}
                    responsiveLayout="scroll"
                    className="p-datatable-gridlines"
                    style={{ width: '100%', border: 'none' }}
                    emptyMessage="Không có dữ liệu xét nghiệm"
                >
                    <Column field="lis_lab_indicator_id" header="Mã chỉ số" sortable />
                    <Column field="lab_indicator_value" header="Kết quả xét nghiệm" body={resultBodyTemplate} sortable />
                    <Column field="normal_values" header="Trị số tham chiếu" body={normalRangeBodyTemplate} />
                    <Column field="unit" header="Đơn vị" sortable />
                </DataTable>
            </div>
        );
    };

    // Nếu không có kết quả xét nghiệm
    if (tests.length === 0 && !loading) {
        return (
            <div className="flex flex-column align-items-center justify-content-center p-3" style={{ width: '100%', minHeight: '300px' }}>
                <i className="pi pi-info-circle text-primary" style={{ fontSize: '3rem' }}></i>
                <h3>Chưa có kết quả xét nghiệm</h3>
                <p>Kết quả xét nghiệm sẽ được hiển thị tại đây sau khi hoàn thành phân tích mẫu</p>
            </div>
        );
    }

    return (
        <div>
            <DataTable
                value={tests}
                expandedRows={expandedRows}
                onRowToggle={(e) => setExpandedRows(e.data)}
                rowExpansionTemplate={rowExpansionTemplate}
                dataKey="test_list_name"  // Using test_list_name as unique key
                loading={loading}
                responsiveLayout="scroll"
                emptyMessage="Không tìm thấy dữ liệu"
                className="p-datatable-gridlines"
                style={{ width: '100%', border: 'none' }}
            >
                <Column expander={allowExpansion} style={{ width: '3em' }} />
                <Column field="test_list_name" header="Tên xét nghiệm" sortable />
                <Column field="sample_code" header="Mã mẫu" sortable />
                <Column field="sample_type" header="Loại mẫu" sortable />
                <Column field="created_at" header="Thời gian tạo" body={dateBodyTemplate} sortable />
                <Column header="Trạng thái" body={statusBodyTemplate} sortable />
                <Column body={(rowData) => (
                    <div className="flex gap-2">
                        <Button icon="pi pi-print" className="p-button-rounded p-button-text" tooltip="In kết quả" />
                        <Button icon="pi pi-eye" className="p-button-rounded p-button-text p-button-info" tooltip="Xem chi tiết" />
                    </div>
                )} header="Thao tác" style={{ width: '10rem' }} />
            </DataTable>
        </div>
    );
};

export default SampleResult;