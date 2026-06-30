import React from 'react';
import { Button } from 'primereact/button';
import { ReportHeaderProps } from '../types/report.types';
import { EXPORT_FORMATS } from '../constants/report.constants';

const ReportHeader: React.FC<ReportHeaderProps> = ({
    title,
    onExport,
    showExport = true
}) => {
    return (
        <div className="flex justify-content-between align-items-center mb-4 p-3 border-bottom-1 surface-border">
            <h2 className="text-2xl font-bold m-0">{title}</h2>

            {showExport && (
                <div className="flex gap-2">
                    {EXPORT_FORMATS.map((format) => (
                        <Button
                            key={format.value}
                            icon={format.icon}
                            label={`Xuất ${format.label}`}
                            outlined
                            size="small"
                            onClick={() => onExport(format.value as 'pdf' | 'excel')}
                            className="p-button-sm"
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export default ReportHeader; 