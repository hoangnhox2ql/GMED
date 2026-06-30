import React from 'react';
import { TestRequest } from '../types/types';

interface PatientInfoCardProps {
    testRequest: TestRequest;
}

const PatientInfoCard: React.FC<PatientInfoCardProps> = ({ testRequest }) => {
    const formatDate = (dateString: string | undefined, showTime: boolean = true): string => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleString('vi-VN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            ...(showTime && {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            })
        });
    };

    const extractInsuranceInfo = (insuranceInfo: string) => {
        if (!insuranceInfo) return { code: '', from: '', to: '' };

        const parts = insuranceInfo.split(' - ');
        if (parts.length >= 3) {
            return {
                code: parts[0],
                from: parts[1],
                to: parts[2]
            };
        }

        return { code: insuranceInfo, from: '', to: '' };
    };

    const insuranceInfo = extractInsuranceInfo(testRequest.patient_infor.insurance_info);

    return (
        <div className="card flex flex-column p-0 mb-2" style={{ borderBottomLeftRadius: '0px', borderBottomRightRadius: '0px' }}>
            <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: '600', color: 'black', marginBottom: '10px' }}>
                <span>Thông tin bệnh nhân</span>
            </div>

            <div className='p-2'>
                <div className="formgrid grid">
                    <p className="col-4">
                        <strong>Họ tên:</strong> <span className="font-medium">{testRequest.patient_infor.patient_name}</span>
                    </p>
                    <p className="col-4">
                        <strong>Ngày sinh:</strong> <span className="font-medium">{formatDate(testRequest.patient_infor.dob, false)}</span>
                    </p>
                    <p className="col-4">
                        <strong>Giới:</strong> <span className="font-medium">{testRequest.patient_infor.gender === 1 ? 'Nam' : 'Nữ'}</span>
                    </p>
                </div>
                <div className="formgrid grid">
                    <p className="col-4">
                        <strong>Số thẻ BHYT:</strong> <span className="font-medium">{insuranceInfo.code}</span>
                    </p>
                    <p className="col-4">
                        <strong>Hạn thẻ từ:</strong> <span className="font-medium">{formatDate(insuranceInfo.from, false)}</span>
                    </p>
                    <p className="col-4">
                        <strong>Đến:</strong> <span className="font-medium">{formatDate(insuranceInfo.to, false)}</span>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default PatientInfoCard; 