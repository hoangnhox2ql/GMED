import { useState } from 'react';
import { UseReportDataReturn, ExportFormat } from '../types/report.types';
import { TOAST_MESSAGES } from '../constants/report.constants';
import { calculateTotal } from '../utils/report.utils';

export const useReportData = <T>(onSuccess?: (message: string) => void, onError?: (message: string) => void): UseReportDataReturn<T> => {
    const [data, setData] = useState<T[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [totalCount, setTotalCount] = useState(0);
    const [dateRangeText, setDateRangeText] = useState('');

    const fetchData = async (params: any) => {
        setIsLoading(true);

        try {
            // This will be implemented by the specific report hook
            // The params object should contain the API call function and parameters
            const { apiCall, apiParams } = params;

            const response = await apiCall(apiParams);

            if (response && response.data) {
                const responseData = Array.isArray(response.data) ? response.data : [];
                setData(responseData);

                // Calculate total - different logic for different data types
                let total = 0;
                if (responseData.length > 0) {
                    const firstItem = responseData[0];
                    if ('completed' in firstItem && 'cancelled' in firstItem) {
                        // Test request stats data
                        total = calculateTotal(responseData, ['completed', 'cancelled']);
                    } else if ('usage_count' in firstItem) {
                        // Device usage stats data
                        total = calculateTotal(responseData, ['usage_count']);
                    } else if ('count' in firstItem) {
                        // Service stats data
                        total = calculateTotal(responseData, ['count']);
                    }
                }
                setTotalCount(total);

                onSuccess?.(TOAST_MESSAGES.SUCCESS.DATA_LOADED);
            } else {
                setData([]);
                setTotalCount(0);
                onError?.(TOAST_MESSAGES.ERROR.LOAD_DATA_FAILED);
            }
        } catch (error) {
            console.error('Error fetching report data:', error);
            setData([]);
            setTotalCount(0);
            onError?.(TOAST_MESSAGES.ERROR.LOAD_DATA_FAILED);
        } finally {
            setIsLoading(false);
        }
    };

    const exportData = async (format: ExportFormat) => {
        try {
            // Simulate export delay
            setTimeout(() => {
                const message = format === 'pdf' ? TOAST_MESSAGES.SUCCESS.EXPORT_PDF : TOAST_MESSAGES.SUCCESS.EXPORT_EXCEL;
                onSuccess?.(message);
            }, 1000);
        } catch (error) {
            console.error('Error exporting data:', error);
            onError?.(TOAST_MESSAGES.ERROR.EXPORT_FAILED);
        }
    };

    return {
        data,
        isLoading,
        totalCount,
        dateRangeText,
        fetchData,
        exportData
    };
};
