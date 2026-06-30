import { api } from '@/modules/admin/api/api';

class KeyService {
    private baseUrl: string;

    constructor() {
        this.baseUrl = `/keys`;
    }

    async getKeys(page: number, limit: number, searchTerm?: string, status?: number) {
        try {
            const params: any = { page, limit };

            // Add search parameter if provided
            if (searchTerm) {
                params.search = searchTerm;
            }

            // Add status parameter if provided
            if (status !== undefined) {
                params.status = status;
            }

            const response = await api.get(this.baseUrl, {
                params
            });
            return response.data;
        } catch (error) {
            console.error('Failed to fetch keys:', error);
            throw error;
        }
    }

    async createKeys(quantity: number) {
        try {
            const response = await api.post(this.baseUrl, { quantity }, {});
            return response.data;
        } catch (error) {
            console.error('Failed to create keys:', error);
            throw error;
        }
    }

    async extendKey(keyId: string, days: number) {
        try {
            const response = await api.put(`${this.baseUrl}/${keyId}/extend`, { additional_days: days });
            return response.data;
        } catch (error) {
            console.error('Failed to extend key lifetime:', error);
            throw error;
        }
    }

    async deleteKey(keyId: string) {
        try {
            const response = await api.delete(`${this.baseUrl}/${keyId}`);
            return response.data;
        } catch (error) {
            console.error('Failed to delete key:', error);
            throw error;
        }
    }
}

export default new KeyService();
