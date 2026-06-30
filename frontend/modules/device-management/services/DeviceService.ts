import { api } from '@/modules/admin/api/api';
import { CreateDeviceRequest, DeviceData, DeviceQueryParams, DeviceUsageStatsResponse } from '@/modules/device-management/types/device.types';
import { Base } from '@/types';

// Device Management APIs
export const ListDevice = async (queryParams?: DeviceQueryParams): Promise<Base.PaginatedApiResponse<DeviceData>> => {
    try {
        const params = new URLSearchParams();

        if (queryParams) {
            Object.entries(queryParams).forEach(([key, value]) => {
                if (value !== undefined) {
                    if (Array.isArray(value)) {
                        value.forEach(v => params.append(key, v));
                    } else {
                        params.append(key, value.toString());
                    }
                }
            });
        }

        const response = await api.get(`/devices?${params.toString()}`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching devices:', error);
        throw error;
    }
};

export const CreateDevice = async (device: CreateDeviceRequest): Promise<Base.ApiResponse<DeviceData>> => {
    try {
        const response = await api.post('/devices', device);
        return response.data;
    } catch (error) {
        console.error('An error occurred while creating device:', error);
        throw error;
    }
};

export const GetDeviceById = async (id: string): Promise<Base.ApiResponse<DeviceData>> => {
    try {
        const response = await api.get(`/devices/${id}`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching device:', error);
        throw error;
    }
};

export const updateDevice = async (id: string, deviceData: Partial<CreateDeviceRequest>): Promise<Base.ApiResponse<DeviceData>> => {
    try {
        const response = await api.put(`/devices/${id}`, deviceData);
        return response.data;
    } catch (error) {
        console.error('An error occurred while updating device:', error);
        throw error;
    }
};

export const ConnectDevice = async (id: string): Promise<Base.ApiResponse<DeviceData>> => {
    try {
        const response = await api.post(`/devices/${id}/connect`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while connecting device:', error);
        throw error;
    }
};

export const DisconnectDevice = async (id: string): Promise<Base.ApiResponse<DeviceData>> => {
    try {
        const response = await api.post(`/devices/${id}/disconnect`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while disconnecting device:', error);
        throw error;
    }
};

export const DeleteDevice = async (id: string): Promise<Base.ApiResponse<void>> => {
    try {
        const response = await api.delete(`/devices/${id}`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while deleting device:', error);
        throw error;
    }
};

export const ActivateDevice = async (id: string): Promise<Base.ApiResponse<DeviceData>> => {
    try {
        const response = await api.post(`/devices/${id}/activate`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while activating device:', error);
        throw error;
    }
};

// Device Usage Stats APIs
export const GetDeviceUsageStats = async (
    params: {
        groupBy: string;
        startDate?: string;
        endDate?: string;
    }
): Promise<DeviceUsageStatsResponse> => {
    try {
        const response = await api.get('/samples/device-usage-stats', {
            params
        });
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching device usage stats:', error);
        throw error;
    }
};
