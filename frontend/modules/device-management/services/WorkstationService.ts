import { WorkstationData } from '@/modules/device-management/types/workstation.types';
import { api } from '@/modules/admin/api/api';

class WorkstationService {
    private baseUrl: string;

    constructor() {
        this.baseUrl = `/workstations`;
    }

    async getWorkstations(): Promise<{ data: WorkstationData[], success: boolean }> {
        try {
            const response = await api.get(this.baseUrl);
            return response.data;
        } catch (error) {
            console.error('Error fetching workstations:', error);
            throw error;
        }
    }

    async updateWorkstation(_id: string, name: string, path: string): Promise<{ message: string, success: boolean, data: WorkstationData }> {
        try {
            const response = await api.put(`${this.baseUrl}/${_id}`, { name, path });
            return response.data;
        } catch (error) {
            console.error('Error updating workstation:', error);
            throw error;
        }
    }

    async createWorkstation(data: Partial<WorkstationData>): Promise<{ message: string, success: boolean }> {
        try {
            // Backend contract: POST /workstations (create)
            const response = await api.post(this.baseUrl, data);
            return response.data;
        } catch (error) {
            console.error('Error creating workstation:', error);
            throw error;
        }
    }

    async deleteWorkstation(_id: string): Promise<{ message: string, success: boolean }> {
        try {
            // Backend contract: DELETE /workstations/:id
            const response = await api.delete(`${this.baseUrl}/${_id}`);
            return response.data;
        } catch (error) {
            console.error('Error deleting workstation:', error);
            throw error;
        }
    }
}

export default new WorkstationService();
