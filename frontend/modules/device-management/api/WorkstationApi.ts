import { api } from '@/modules/admin/api/api';

export const ListWorkstations = async (params?: { search?: string; status?: string; page?: number; pageSize?: number }) => {
    try {
        // Send a GET request to the backend workstations endpoint using the api module
        const response = await api.get('/workstations', {
            params: {
                search: params?.search,
                status: params?.status !== 'all' ? params?.status : undefined,
                page: params?.page,
                limit: params?.pageSize
            }
        });

        // The result is directly available in response.data
        console.log('Workstations fetched successfully:', response.data);
        return response.data;
    } catch (error) {
        console.error('An error occurred while fetching workstations:', error);
        throw error;
    }
};

type CreateWorkstation = {
    name: string;
    workstation_link: string;
};

export const CreateWorkstation = async (workstation: CreateWorkstation) => {
    try {
        console.log('Creating workstation:', workstation);

        const response = await api.post('/workstations', workstation);

        return response.data;
    } catch (error) {
        console.error('Error in CreateWorkstation:', error);
        throw error;
    }
};

type UpdateWorkstation = {
    name?: string;
    workstation_link?: string;
    key?: string;
    status?: number;
};

export const UpdateWorkstation = async (workstationId: string, workstation: UpdateWorkstation) => {
    try {
        const response = await api.put(`/workstations/${workstationId}`, workstation);

        console.log('Workstation updated successfully:', response.data);
        return response.data;
    } catch (error) {
        console.error('An error occurred while updating workstation:', error);
        throw error;
    }
};

export const DeleteWorkstation = async (workstationId: string) => {
    try {
        const response = await api.delete(`/workstations/${workstationId}`);

        return response.data;
    } catch (error) {
        console.error('An error occurred while deleting workstation:', error);
        throw error;
    }
};

export const ActivateWorkstation = async (workstationId: string) => {
    try {
        const response = await api.post(`/workstations/${workstationId}/activate`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while activating workstation:', error);
        throw error;
    }
};

export const DeactivateWorkstation = async (workstationId: string) => {
    try {
        const response = await api.post(`/workstations/${workstationId}/deactivate`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while deactivating workstation:', error);
        throw error;
    }
};
