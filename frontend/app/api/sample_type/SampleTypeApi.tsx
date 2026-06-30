import { api } from '@/modules/admin/api/api';

export const ListSampleTypes = async (page?: number, limit?: number) => {
    try {
        // Send a GET request to the backend sample-types endpoint using the api module
        const response = await api.get('/sample-types', {
            params: {
                page: page,
                limit: limit
            }
        });

        // The result is directly available in response.data
        console.log('Sample Types fetched successfully:', response.data);
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching Sample Types:', error);
        return { success: false, message: 'An error occurred while fetching Sample Types' };
    }
};
