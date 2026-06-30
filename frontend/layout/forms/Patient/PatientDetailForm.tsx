import React from 'react';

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

interface PatientDetailsProps {
    patient: Patient | null;
}

const PatientDetails: React.FC<PatientDetailsProps> = ({ patient }) => {
    if (!patient) {
        return <div>Vui lòng chọn một bệnh nhân.</div>;
    }

    return (
        <div style={{ border: '1px solid #d9d9d9', borderRadius: '5px', overflow: 'hidden', width: '600px' }}>
            <div style={{ backgroundColor: '#A2D2F8', padding: '10px' }}>
                <h3 style={{ margin: 0 }}>Thông Tin Bệnh Nhân</h3>
            </div>
            <div style={{ padding: '15px', lineHeight: '1.8', fontSize: '16px' }}>
                <div style={{display:'flex', gap:'20px'}}>
                    <p><span style={{fontSize:'14px', fontWeight: 'bold'}}>Họ tên:</span> {patient.name}</p>
                    <p><span style={{fontSize:'14px', fontWeight: 'bold'}}>Tuổi:</span> {patient.age}</p>
                    <p><span style={{fontSize:'14px', fontWeight: 'bold'}}>Giới:</span> {patient.gender}</p>
                </div>
                <div style={{display:'flex', gap:'20px'}}>
                    <p><span style={{fontSize:'14px', fontWeight: 'bold'}}>Số thẻ BHYT:</span> {patient.healthCard}</p>
                    <p><span style={{fontSize:'14px', fontWeight: 'bold'}}>Hạn thẻ từ:</span> 01/01/2024 <span style={{fontSize:'14px', fontWeight: 'bold'}}>đến:</span> 31/12/2024</p>
                </div>

                <p><span style={{fontSize:'14px', fontWeight: 'bold'}}>Địa chỉ:</span> {patient.address}</p>
            </div>
        </div>
    );
};

export default PatientDetails;
