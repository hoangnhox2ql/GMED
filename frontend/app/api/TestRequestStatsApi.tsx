import { api } from '@/modules/admin/api/api';

/**
 * Fetches test request statistics data
 * @param params Object containing query parameters for filtering statistics
 * @returns The test request statistics data
 */
export const GetTestRequestStats = async (params: {
    groupBy: 'day' | 'month';
    startDate?: string;
    endDate?: string;
    type: 'request' | 'sample';
}) => {
    try {
        // Send a GET request to the backend test-requests/stats endpoint using the api module
        const response = await api.get('/test-requests/stats', { params });

        // The result is directly available in response.data
        console.log('Test request statistics fetched successfully:', response.data);
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching test request statistics:', error);
        throw error;
    }
};
