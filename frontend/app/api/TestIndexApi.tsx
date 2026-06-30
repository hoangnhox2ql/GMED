import { api } from '../../modules/admin/api/api';

export const GetDeviceTestIndices = async (
    deviceId: string,
    params?: { page?: number; limit?: number; search?: string }
) => {
    try {
        const query = new URLSearchParams();
        if (params?.page) query.append('page', String(params.page));
        if (params?.limit) query.append('limit', String(params.limit));
        if (params?.search) query.append('search', params.search);
        const response = await api.get(`/devices/${deviceId}/test-indexes?${query.toString()}`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching device test indices:', error);
        throw error;
    }
};

export const GetTestIndexList = async (page: number, limit: number, search?: string) => {
    try {
        const query = `/test-indices?page=${page}&limit=${limit}` +
            (search && search.trim() ? `&search=${encodeURIComponent(search.trim())}` : '');
        const response = await api.get(query);

        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching Test Index Lists:', error);
        return null;
    }
};

export const DeleteTestIndexById = async (id: string) => {
    try {
        const response = await api.delete(`/test-indices/${id}`);
        
        return response.data;
    } catch (error) {
        console.error('An error occurred while deleting Test Index:', error);
        return null;
    }
}

export const UpdateDeviceTestIndex = async (deviceId: string, testIndexId: string, data: any) => {
    try {
        const response = await api.put(`/devices/${deviceId}/test-indexes/${testIndexId}`, data);
        return response.data;
    } catch (error) {
        console.error('An error occurred while updating device test index:', error);
        throw error;
    }
};

export const AddDeviceTestIndex = async (deviceId: string, data: {
    device_code: string;
    device_test_index: string;
    device_unit: string;
    convert_to: number;
    status: boolean;
    test_index: string;
}) => {
    try {
        const response = await api.post(`/devices/${deviceId}/test-indexes`, data);
        return response.data;
    } catch (error) {
        console.error('An error occurred while adding device test index:', error);
        throw error;
    }
};