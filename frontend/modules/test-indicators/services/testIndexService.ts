import { api } from '@/modules/admin/api/api';
import { API_ENDPOINTS } from '@/modules/master-data/constants/api_endpoint';

export const testIndexService = {
    /**
     * Delete a test index by ID
     * @param id - The ID of the test index to delete
     * @returns Promise<boolean> - Returns true if successful, false otherwise
     */
    deleteTestIndex: async (id: string): Promise<boolean> => {
        try {
            await api.delete(`${API_ENDPOINTS.TEST_INDICATORS}/${id}`, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            return true;
        } catch (error) {
            console.error('Error deleting test index:', error);
            throw error;
        }
    },

    /**
     * Create a new test index
     * @param testIndexData - The test index data to create
     * @returns Promise<any> - Returns the created test index
     */
    createTestIndex: async (testIndexData: any): Promise<any> => {
        try {
            const response = await api.post(API_ENDPOINTS.TEST_INDICATORS, testIndexData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            return response.data;
        } catch (error) {
            console.error('Error creating test index:', error);
            throw error;
        }
    },

    /**
     * Update a test index by ID
     * @param id - The ID of the test index to update
     * @param testIndexData - The updated test index data
     * @returns Promise<any> - Returns the updated test index
     */
    updateTestIndex: async (id: string, testIndexData: any): Promise<any> => {
        try {
            const response = await api.put(`${API_ENDPOINTS.TEST_INDICATORS}/${id}`, testIndexData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            return response.data;
        } catch (error) {
            console.error('Error updating test index:', error);
            throw error;
        }
    },

    /**
     * Get all test indices with pagination and filtering
     * @param params - Query parameters for pagination and filtering
     * @returns Promise<any> - Returns the list of test indices
     */
    getTestIndices: async (params: any): Promise<any> => {
        try {
            const response = await api.get(API_ENDPOINTS.TEST_INDICATORS, {
                params,
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            return response.data;
        } catch (error) {
            console.error('Error fetching test indices:', error);
            throw error;
        }
    },

    /**
     * Get a test index by ID
     * @param id - The ID of the test index to retrieve
     * @returns Promise<any> - Returns the test index
     */
    getTestIndexById: async (id: string): Promise<any> => {
        try {
            const response = await api.get(`${API_ENDPOINTS.TEST_INDICATORS}/${id}`, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            return response.data;
        } catch (error) {
            console.error('Error fetching test index:', error);
            throw error;
        }
    }
};
