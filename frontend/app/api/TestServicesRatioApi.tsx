import { api } from '@/modules/admin/api/api';

/**
 * Fetches test services ratio statistics data
 * @param params Object containing query parameters for filtering statistics
 * @returns The test services ratio statistics data
 */
export const GetTestServicesRatio = async (params: {
    groupBy: 'day' | 'month';
    startDate?: string;
    endDate?: string;
}) => {
    try {
        // Send a GET request to the backend test-requests/services-ratio endpoint using the api module
        const response = await api.get('/test-requests/services-ratio', { params });
        
        // The result is directly available in response.data
        console.log('Test services ratio statistics fetched successfully:', response.data);
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching test services ratio statistics:', error);
        throw error;
    }
};
