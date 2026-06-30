import React from 'react';
import { ListBox } from 'primereact/listbox';
import { Divider } from 'primereact/divider';

export interface Patient {
    id: string;
    barcode: string;
    requestDate: string;
    status: string;
    completionDate: string;
    name: string;
    gender: string;
    age: number;
    healthCard: string;
    address: string;
    testResults: TestResult[];
}

export interface TestResult {
    index: string;
    result: string;
    referenceRange: string;
    unit: string;
    technician: string;
}

interface PatientListProps {
    patients: Patient[];
    selectedPatient: Patient | null;
    onSelect: (patient: Patient) => void;
}

const PatientList: React.FC<PatientListProps> = ({ patients, selectedPatient, onSelect }) => {
    return (
        <div style={{ height: '400px', overflowY: 'scroll' }}>
            <ListBox
                value={selectedPatient}
                options={patients}
                optionLabel="id" // Thuộc tính hiển thị trong danh sách
                optionValue="id" // Giá trị được chọn
                itemTemplate={(patient: Patient) => (
                <div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <span
                                style={{
                                    color: patient.status === 'Hoàn thành' ? 'green' : 'red',
                                    marginRight: '8px'
                                }}
                            >
                                ●
                            </span>
                            <span >Mã chỉ định: <span style={{ fontWeight: 'bold' }}>{patient.id}</span> </span>
                        </div>
                        <div style={{ marginLeft: '20px', fontSize: '14px' }}>Mã barcode: <span style={{ fontWeight: 'bold' }}>{patient.barcode}</span></div>
                        <div style={{ marginLeft: '20px', fontSize: '14px' }}>Đang phân tích: {patient.requestDate}</div>
                    </div>
                    <Divider />
                </div>
                    
                )}
                onChange={(e) => onSelect(e.value)}
            />
        </div>
    );
};

export default PatientList;
