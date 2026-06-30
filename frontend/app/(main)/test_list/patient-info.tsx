'use client';

import React from 'react';
import { Tag } from 'primereact/tag';
import CardHeader from '@/layout/components/CardHeader';
import { format } from 'date-fns';
import { TestRequestDetails } from './type';

interface PatientInfoProps {
    testRequestDetails: TestRequestDetails | null;
}

const PatientInfo: React.FC<PatientInfoProps> = ({ testRequestDetails }) => {
    if (!testRequestDetails) {
        return null;
    }

    const { test_request } = testRequestDetails;

    return (
        <div className="col-6" style={{ paddingRight: '0.5rem', paddingLeft: 0 }}>
            <CardHeader title="Thông tin bệnh nhân" headerStyle={{ padding: '6px' }}>
                <div className="flex flex-wrap gap-1 align-items-center">
                    {/* Họ tên */}
                    <div className="flex align-items-center gap-1">
                        <span className="font-bold text-600">Họ tên:</span>
                        <Tag
                            value={test_request.patient_infor.patient_name}
                            severity="secondary"
                            style={{
                                backgroundColor: '#0000000D',
                                color: '#495057',
                                border: '1px solid #6c757d',
                                fontSize: '1rem',
                                fontWeight: 'bold',
                                maxWidth: '180px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                            }}
                        />
                    </div>

                    {/* Mức ưu tiên */}
                    <div className="flex align-items-center gap-1">
                        <span className="font-bold text-600">Ưu tiên:</span>
                        <Tag
                            value={
                                test_request.priority === 3 ? 'Cấp cứu' :
                                    test_request.priority === 2 ? 'Chăm sóc cấp 1' :
                                        'Thường'
                            }
                            severity={
                                test_request.priority === 3 ? 'danger' :
                                    test_request.priority === 2 ? 'warning' :
                                        'info'
                            }
                            style={{
                                fontSize: '1rem',
                                fontWeight: 'bold'
                            }}
                        />
                    </div>

                    {/* Tuổi */}
                    <div className="flex align-items-center gap-1">
                        <span className="font-bold text-600">Tuổi:</span>
                        <Tag
                            value={new Date().getFullYear() - new Date(test_request.patient_infor.dob).getFullYear()}
                            severity="secondary"
                            style={{
                                backgroundColor: '#0000000D',
                                color: '#495057',
                                border: '1px solid #6c757d',
                                fontSize: '1rem',
                                fontWeight: 'bold'
                            }}
                        />
                    </div>

                    {/* Giới tính */}
                    <div className="flex align-items-center gap-1">
                        <span className="font-bold text-600">Giới:</span>
                        <Tag
                            value={test_request.patient_infor.gender === 1 ? 'Nam' : 'Nữ'}
                            severity="secondary"
                            style={{
                                backgroundColor: '#0000000D',
                                color: '#495057',
                                border: '1px solid #6c757d',
                                fontSize: '1rem',
                                fontWeight: 'bold'
                            }}
                        />
                    </div>

                    {/* Chiều cao */}
                    <div className="flex align-items-center gap-1">
                        <span className="font-bold text-600">Chiều cao:</span>
                        <Tag
                            value={test_request.patient_infor.height || 'N/A'}
                            severity="secondary"
                            style={{
                                backgroundColor: '#0000000D',
                                color: '#495057',
                                border: '1px solid #6c757d',
                                fontSize: '1rem',
                                fontWeight: 'bold'
                            }}
                        />
                    </div>

                    {/* Cân nặng */}
                    <div className="flex align-items-center gap-1">
                        <span className="font-bold text-600">Cân nặng:</span>
                        <Tag
                            value={test_request.patient_infor.weight || 'N/A'}
                            severity="secondary"
                            style={{
                                backgroundColor: '#0000000D',
                                color: '#495057',
                                border: '1px solid #6c757d',
                                fontSize: '1rem',
                                fontWeight: 'bold'
                            }}
                        />
                    </div>

                    {/* Huyết áp */}
                    <div className="flex align-items-center gap-1">
                        <span className="font-bold text-600">Huyết áp:</span>
                        <Tag
                            value={test_request.patient_infor.blood_pressure || 'N/A'}
                            severity="secondary"
                            style={{
                                backgroundColor: '#0000000D',
                                color: '#495057',
                                border: '1px solid #6c757d',
                                fontSize: '1rem',
                                fontWeight: 'bold'
                            }}
                        />
                    </div>

                    {/* Thông tin BHYT */}
                    {(() => {
                        const insuranceInfo = test_request.patient_infor.insurance_info || '';
                        const parts = insuranceInfo.split(' - ');
                        const bhytNumber = parts[0] || 'N/A';
                        const startDate = parts[1] ? format(new Date(parts[1]), 'dd/MM/yy') : 'N/A';
                        const endDate = parts[2] ? format(new Date(parts[2]), 'dd/MM/yy') : 'N/A';

                        return (
                            <>
                                <div className="flex align-items-center gap-1">
                                    <span className="font-bold text-600">BHYT:</span>
                                    <Tag
                                        value={bhytNumber}
                                        severity="secondary"
                                        style={{
                                            backgroundColor: '#0000000D',
                                            color: '#495057',
                                            border: '1px solid #6c757d',
                                            fontSize: '1rem',
                                            fontWeight: '600',
                                            maxWidth: '100px',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap'
                                        }}
                                    />
                                </div>
                                <div className="flex align-items-center gap-1">
                                    <span className="font-bold text-600">Từ:</span>
                                    <Tag
                                        value={startDate}
                                        severity="secondary"
                                        style={{
                                            backgroundColor: '#0000000D',
                                            color: '#495057',
                                            border: '1px solid #6c757d',
                                            fontSize: '1rem',
                                            fontWeight: '600'
                                        }}
                                    />
                                </div>
                                <div className="flex align-items-center gap-1">
                                    <span className="font-bold text-600">Đến:</span>
                                    <Tag
                                        value={endDate}
                                        severity="secondary"
                                        style={{
                                            backgroundColor: '#0000000D',
                                            color: '#495057',
                                            border: '1px solid #6c757d',
                                            fontSize: '1rem',
                                            fontWeight: '600'
                                        }}
                                    />
                                </div>
                            </>
                        );
                    })()}
                </div>
            </CardHeader>
        </div>
    );
};

export default PatientInfo;
