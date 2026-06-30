import { api } from '@/modules/admin/api/api';
import { SampleType, FormData } from '@/modules/sample-type/types';
import { ApiResponse } from '@/modules/master-data/types/base-types';
import { API_ENDPOINTS } from '@/modules/sample-type/constants';

interface SampleTypeListParams {
    page: number;
    limit: number;
    sort?: string;
    search?: string;
}

export const sampleTypeService = {
    async getSampleTypes(params: SampleTypeListParams) {
        const response = await api.get<ApiResponse<SampleType>>(`${API_ENDPOINTS.SAMPLE_TYPES}`, {
            headers: {
                'Content-Type': 'application/json'
            },
            params
        });
        return response.data;
    },

    async createSampleType(data: FormData) {
        const response = await api.post<SampleType>(`${API_ENDPOINTS.SAMPLE_TYPES}`, data, {
            headers: {
                'Content-Type': 'application/json'
            }
        });
        return response.data;
    },

    async updateSampleType(id: string, data: FormData) {
        const response = await api.put<SampleType>(`${API_ENDPOINTS.SAMPLE_TYPES}/${id}`, data, {
            headers: {
                'Content-Type': 'application/json'
            }
        });
        return response.data;
    },

    async deleteSampleType(id: string) {
        const response = await api.delete(`${API_ENDPOINTS.SAMPLE_TYPES}/${id}`, {
            headers: {
                'Content-Type': 'application/json'
            }
        });
        return response.data;
    }
};
