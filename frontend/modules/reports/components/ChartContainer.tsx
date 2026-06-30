import React from 'react';
import { Chart } from 'primereact/chart';
import { ChartComponentProps } from '../types/report.types';
import { DEFAULT_CHART_HEIGHT } from '../constants/report.constants';

const ChartContainer: React.FC<ChartComponentProps> = ({
    title,
    data,
    options,
    type,
    height = DEFAULT_CHART_HEIGHT,
    totalCount,
    totalLabel,
    dateRangeText
}) => {
    return (
        <div className="card">
            {/* Chart Title and Stats */}
            {(title || totalCount !== undefined || dateRangeText) && (
                <div className="mb-4">
                    {title && (
                        <h3 className="text-xl font-bold mb-3 text-center">
                            {title}
                        </h3>
                    )}

                    {totalCount !== undefined && totalLabel && (
                        <div className="flex justify-content-center mb-2">
                            <div className="text-center">
                                <span className="text-600 text-sm">{totalLabel}</span>
                                <div className="text-2xl font-bold text-primary">
                                    {totalCount.toLocaleString()}
                                </div>
                            </div>
                        </div>
                    )}

                    {dateRangeText && (
                        <div className="text-center text-600 text-sm">
                            {dateRangeText}
                        </div>
                    )}
                </div>
            )}

            {/* Chart */}
            <div className="chart-container" style={{ height }}>
                {data && options ? (
                    <Chart
                        type={type}
                        data={data}
                        options={options}
                        style={{ height: '100%' }}
                    />
                ) : (
                    <div className="flex align-items-center justify-content-center h-full">
                        <div className="text-center">
                            <i className="pi pi-chart-line text-4xl text-300 mb-3"></i>
                            <p className="text-600">Chưa có dữ liệu biểu đồ</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ChartContainer; 