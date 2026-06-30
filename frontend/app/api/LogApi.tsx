import { api } from '@/modules/admin/api/api';

export const getLogs = async (page: number, limit: number) => {
    try {
        const response = await api.get(`/access-history?page=${page}&limit=${limit}`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching logs:', error);
        throw error;
    }
};
