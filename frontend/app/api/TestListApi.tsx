import { api } from '@/modules/admin/api/api';

export const GetTestLists = async (page: number, limit: number, status?: boolean) => {
    try {
        // Build query parameters
        let queryParams = `page=${page}&limit=${limit}`;
        if (status !== undefined) {
            queryParams += `&status=${status}`;
        }

        // Send a GET request to the backend test-lists endpoint using the api module
        const response = await api.get(`/test-lists?${queryParams}`);

        // The result is directly available in response.data
        console.log('Test Lists fetched successfully:', response.data);
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching Test Lists:', error);
        throw error;
    }
};