import React, { useState, useEffect } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { FilterMatchMode } from 'primereact/api';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { format } from 'date-fns';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';
import 'primeflex/primeflex.css';

interface TestListItem {
    test_list_name?: string;
}

interface SampleData {
    id?: string;
    sample_code?: string;
    sample_type?: string;
    test_list_name?: string;
    all_test_lists?: (string | TestListItem)[];
    sample_date?: string;
    technician?: string;
    status_logs?: string[];
    device_codes?: string[];
}

interface SampleTypeDataTableProps {
    sampleData?: SampleData[];
    withDevice?: boolean;
}

const SampleTypeDataTable: React.FC<SampleTypeDataTableProps> = ({ sampleData = [], withDevice = false }) => {
    const [samples, setSamples] = useState<SampleData[]>([]);
    const [filters, setFilters] = useState<{
        sample_code: { value: string | null; matchMode: FilterMatchMode };
        sample_type: { value: string | null; matchMode: FilterMatchMode };
    }>({
        sample_code: { value: null, matchMode: FilterMatchMode.STARTS_WITH },
        sample_type: { value: null, matchMode: FilterMatchMode.EQUALS }
    });

    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        // Process data from props if available
        if (sampleData && sampleData.length > 0) {
            console.log('Sample data received:', sampleData);

            // Ensure each item has a unique ID and extract technician info from status_logs
            const samplesWithIds = sampleData.map((item, index) => {
                // Extract technician info from status_logs if available
                let technician = 'N/A';
                if (item.status_logs && item.status_logs.length > 0) {
                    const latestLog = item.status_logs[item.status_logs.length - 1];
                    const parts = latestLog.split(' - ');
                    if (parts.length >= 3) {
                        technician = parts[2]; // Person who performed the task
                    }
                }

                return {
                    ...item,
                    id: item.id || `sample-${index}`,
                    technician: technician
                };
            });

            setSamples(samplesWithIds);
        } else {
            // If no data, set an empty array (don't generate fake data)
            setSamples([]);
        }
        setLoading(false);
    }, [sampleData]);

    const dateBodyTemplate = (rowData: SampleData) => {
        if (rowData.sample_date) {
            return formatDate(new Date(rowData.sample_date));
        }
        return 'N/A';
    };

    const formatDate = (value: Date) => {
        return format(new Date(value), 'dd/MM/yyyy HH:mm');
    };

    const testServicesBodyTemplate = (rowData: SampleData) => {
        if (!rowData.all_test_lists || !Array.isArray(rowData.all_test_lists) || rowData.all_test_lists.length === 0) {
            return <span>Không có dịch vụ</span>;
        }

        return (
            <div className="flex flex-column gap-1">
                {rowData.all_test_lists.map((test, index) => (
                    <div
                        key={index}
                        style={{
                            padding: '4px 8px',
                            backgroundColor: '#f8f9fa',
                            border: '1px solid #dee2e6',
                            borderRadius: '8px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '100%',
                            fontSize: '0.875rem',
                            color: '#495057'
                        }}
                    >
                        {typeof test === 'object' ? test.test_list_name || 'Không tên' : String(test)}
                    </div>
                ))}
            </div>
        );
    };

    const devicesBodyTemplate = (rowData: SampleData) => {
        if (!rowData.device_codes || !Array.isArray(rowData.device_codes) || rowData.device_codes.length === 0) {
            return <span>Không có dịch vụ</span>;
        }

        return (
            <div className="flex flex-column gap-1">
                {rowData.device_codes.map((device, index) => (
                    <div
                        key={index}
                        style={{
                            padding: '4px 8px',
                            backgroundColor: '#f8f9fa',
                            border: '1px solid #dee2e6',
                            borderRadius: '8px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '100%',
                            fontSize: '0.875rem',
                            color: '#495057'
                        }}
                    >
                        {device}
                    </div>
                ))}
            </div>
        );
    };

    // If no sample data
    if (samples.length === 0 && !loading) {
        return (
            <div className="flex flex-column align-items-center justify-content-center p-3" style={{ width: '100%', minHeight: '300px' }}>
                <i className="pi pi-info-circle text-primary" style={{ fontSize: '3rem' }}></i>
                <h3>Chưa có mẫu nào được phân tích</h3>
            </div>
        );
    }

    return (
        <DataTable value={samples} dataKey="id" loading={loading} responsiveLayout="scroll" emptyMessage="Không tìm thấy dữ liệu" className="p-datatable-gridlines" style={{ width: '100%', border: 'none' }}>
            <Column field="sample_code" header="Mã Barcode" sortable style={{ minWidth: '12rem' }} />
            <Column field="sample_type" header="Loại Mẫu" sortable style={{ minWidth: '12rem' }} />
            <Column header="Dịch Vụ Xét Nghiệm" body={testServicesBodyTemplate} style={{ minWidth: '16rem' }} />
            {withDevice && <Column header="Thiết Bị" body={devicesBodyTemplate} style={{ minWidth: '16rem' }} />}
            <Column field="sample_date" header="Thời Gian Lấy" body={dateBodyTemplate} sortable style={{ minWidth: '14rem' }} />
            <Column field="technician" header="Kỹ Thuật Viên Thực Hiện" sortable style={{ minWidth: '14rem' }} />
        </DataTable>
    );
};

export default SampleTypeDataTable;
