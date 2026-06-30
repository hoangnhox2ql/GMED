import React from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';

const patientData = {
    id: '123456',
    barcode: 'ABC123',
    requestDate: '2025-01-15',
    status: 'Completed',
    completionDate: '2025-01-16',
    name: 'Nguyen Van A',
    gender: 'Male',
    age: 30,
    healthCard: 'HC123456',
    address: '123 Main Street, Hanoi, Vietnam',
    testResults: [
        { index: 'RBC', result: '4.8', referenceRange: '4.1 - 5.9', unit: 'µL', technician: 'hoant' },
        { index: 'Hemoglobin', result: '13.8', referenceRange: '4.5 - 8.0', unit: 'g/dL', technician: 'hoant' },
        { index: 'Hematocrit', result: '42', referenceRange: '42 - 53', unit: '%', technician: 'hoant' },
        { index: 'WBC', result: '8,500', referenceRange: '4,000 - 11,000', unit: 'µL', technician: 'hoant' },
        { index: 'PLT', result: '250,000', referenceRange: '150,000 - 450,000', unit: 'µL', technician: 'hoant' },
        { index: 'PNeutrophils', result: '60', referenceRange: '40 - 70', unit: '%', technician: 'hoant' },
        { index: 'Lymphocytes', result: '30', referenceRange: '20 - 40', unit: '%', technician: 'hoant' },
        { index: 'Monocytes', result: '2', referenceRange: '2 - 8', unit: '%', technician: 'hoant' }
    ]
};

const LabTestForm = ({ patient = patientData, onApprove }: { patient?: typeof patientData, onApprove: () => void }) => {
    // Hàm để kiểm tra nếu kết quả vượt ngoài khoảng tham chiếu
    const isOutOfRange = (result: string, referenceRange: string) => {
        const [min, max] = referenceRange.split('-').map((value) => parseFloat(value.trim()));
        const numericResult = parseFloat(result.replace(',', ''));
        return numericResult < min || numericResult > max;
    };

    // Hàm để tùy chỉnh style của cột kết quả
    const resultBodyTemplate = (rowData: { result: string, referenceRange: string }) => {
        const outOfRange = isOutOfRange(rowData.result, rowData.referenceRange);
        return (
            <span
                className={`result-cell ${outOfRange ? 'out-of-range' : ''}`}
                style={{ fontWeight: outOfRange ? 'bold' : 'normal', color: outOfRange ? 'red' : 'inherit' }}
            >
                {rowData.result}
            </span>
        );
    };

    const rowStyle = (rowData: { result: string, referenceRange: string }) => {
        const outOfRange = isOutOfRange(rowData.result, rowData.referenceRange);
        return {
            backgroundColor: outOfRange ? '#C8E6C959' : 'inherit'
        };
    };

    return (
        <div className="card lab-test-form" style={{ fontFamily: 'Arial, sans-serif', padding: '20px' }}>
            <h3 className="table-title" style={{ marginBottom: '20px', fontSize: '18px', fontWeight: 'bold' }}>
                Công thức máu toàn phần
            </h3>
            <DataTable
                value={patient.testResults}
                className="test-results-table"
                responsiveLayout="scroll"
                rowClassName={rowStyle}
                style={{ width: '100%', borderCollapse: 'collapse' }}
            >
                <Column field="index" header="Chỉ số" style={{ padding: '10px', textAlign: 'left' }} />
                <Column
                    field="result"
                    header="Kết quả xét nghiệm"
                    body={resultBodyTemplate}
                    style={{ padding: '10px', textAlign: 'left' }}
                />
                <Column
                    field="referenceRange"
                    header="Trị số tham chiếu"
                    style={{ padding: '10px', textAlign: 'left' }}
                />
                <Column field="unit" header="Đơn vị" style={{ padding: '10px', textAlign: 'left' }} />
                <Column
                    field="technician"
                    header="Kỹ thuật viên thực hiện"
                    style={{ padding: '10px', textAlign: 'left' }}
                />
            </DataTable>
            <button
                className="approve-button"
                onClick={onApprove}
                style={{
                    marginTop: '20px',
                    padding: '10px 20px',
                    backgroundColor: '#007bff',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer'
                }}
            >
                Duyệt kết quả
            </button>
        </div>
    );
};

export default LabTestForm;
