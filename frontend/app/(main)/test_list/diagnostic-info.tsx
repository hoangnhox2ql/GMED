'use client';

import React from 'react';
import { Tag } from 'primereact/tag';
import CardHeader from '@/layout/components/CardHeader';
import { TestRequestDetails } from './type';

interface DiagnosticInfoProps {
    testRequestDetails: TestRequestDetails | null;
}

const DiagnosticInfo: React.FC<DiagnosticInfoProps> = ({ testRequestDetails }) => {
    if (!testRequestDetails) {
        return null;
    }

    const { test_request } = testRequestDetails;

    return (
        <div className="col-6" style={{ paddingLeft: '0.5rem', paddingRight: 0 }}>
            <CardHeader title="Thông tin chẩn đoán sơ bộ" headerStyle={{ padding: '6px' }}>
                <div className="grid">
                    <div className="col-6">
                        <div className="flex align-items-center gap-1">
                            <span className="font-bold text-600">Bác sĩ:</span>
                            <Tag
                                value={test_request.doctor_infor.doctor_name}
                                severity="secondary"
                                style={{
                                    backgroundColor: '#0000000D',
                                    color: '#495057',
                                    border: '1px solid #6c757d',
                                    fontSize: '1rem',
                                    fontWeight: 'bold',
                                    maxWidth: '200px',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap'
                                }}
                            />
                        </div>
                    </div>
                    <div className="col-6">
                        <div className="flex align-items-center gap-1">
                            <span className="font-bold text-600">Khoa:</span>
                            <Tag
                                value={test_request.doctor_infor.department}
                                severity="secondary"
                                style={{
                                    backgroundColor: '#0000000D',
                                    color: '#495057',
                                    border: '1px solid #6c757d',
                                    fontSize: '1rem',
                                    fontWeight: 'bold',
                                    maxWidth: '200px',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap'
                                }}
                            />
                        </div>
                    </div>
                    <div className="col-12">
                        <div className="flex align-items-center gap-1">
                            <span className="font-bold text-600">Chuẩn đoán:</span>
                            <span style={{ fontSize: '1rem', fontWeight: '600' }}>
                                {test_request.doctor_infor.diagnostic || 'Chưa có'}
                            </span>
                        </div>
                    </div>
                </div>
            </CardHeader>
        </div>
    );
};

export default DiagnosticInfo;
