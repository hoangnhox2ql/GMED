import { useState, useEffect } from 'react';
import { ChartData, ChartOptions, UseChartDataReturn } from '../types/report.types';
import { createLineChartData, createBarChartData, createPieChartData, createLineChartOptions, createBarChartOptions, createPieChartOptions, createEmptyChartData, createEmptyChartOptions } from '../utils/report.utils';
import { CHART_LABELS } from '../constants/report.constants';

export const useChartData = (initialChartType: 'line' | 'bar' | 'pie' = 'line'): UseChartDataReturn => {
    const [chartData, setChartData] = useState<ChartData | null>(null);
    const [chartOptions, setChartOptions] = useState<ChartOptions | null>(null);

    // Initialize empty chart on mount
    useEffect(() => {
        initializeEmptyChart(initialChartType);
    }, [initialChartType]);

    const initializeEmptyChart = (chartType: 'line' | 'bar' | 'pie', message?: string) => {
        const emptyData = createEmptyChartData(message);
        const emptyOptions = createEmptyChartOptions(chartType, message);

        setChartData(emptyData);
        setChartOptions(emptyOptions);
    };

    const updateChartData = (data: any[], chartType: 'line' | 'bar' | 'pie' = 'line') => {
        if (!data || data.length === 0) {
            initializeEmptyChart(chartType, CHART_LABELS.MISSING_DATA);
            return;
        }

        let newChartData: ChartData;
        let newChartOptions: ChartOptions;

        switch (chartType) {
            case 'line':
                // For line charts, we expect data with date labels and multiple datasets
                const labels = data.map((item) => item.date || item.label);
                const datasets = [
                    { key: 'completed', label: CHART_LABELS.COMPLETED },
                    { key: 'cancelled', label: CHART_LABELS.CANCELLED }
                ];
                newChartData = createLineChartData(data, labels, datasets);
                newChartOptions = createLineChartOptions();
                break;

            case 'bar':
                // For bar charts, we expect data with device/service names and counts
                newChartData = createBarChartData(data, 'device_name', 'usage_count', CHART_LABELS.DEVICE_USAGE);
                newChartOptions = createBarChartOptions();
                break;

            case 'pie':
                // For pie charts, we expect data with service names and counts
                newChartData = createPieChartData(data, 'service_name', 'count');
                newChartOptions = createPieChartOptions();
                break;

            default:
                newChartData = createEmptyChartData();
                newChartOptions = createEmptyChartOptions(chartType);
        }

        setChartData(newChartData);
        setChartOptions(newChartOptions);
    };

    return {
        chartData,
        chartOptions,
        updateChartData,
        initializeEmptyChart
    };
};
