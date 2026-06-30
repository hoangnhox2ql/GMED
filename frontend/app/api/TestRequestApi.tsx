import { api } from '@/modules/admin/api/api';
import { getApiErrorMessage } from '@/modules/admin/api/apiError';

export type TestRequest = {
    test_request: {
        doctor_infor: {
            doctor_name: string;
            department: string;
            diagnostic: string;
        };
        patient_infor: {
            patient_name: string;
            dob: string;
            address: string;
            insurance_info: {
                number_insurance: string;
                start_date: string;
                end_date: string;
            };
        };
    };
    test_lists: string[];
};

export enum Priority {
    'Thường' = 1,
    'Chăm sóc cấp 1' = 2,
    'Cấp cứu' = 3,
}

export type SearchParameter = {
    page: number;
    limit: number;
    start_date?: string;
    end_date?: string;
    priority?: Priority;
    status?: number;
    sort?: string;
    search?: string;
};

export const CreateTestRequest = async (test_request: TestRequest) => {
    try {
        const response = await api.post('/test-requests', test_request);
        return response.data;
    } catch (error) {
        console.error('An error occurred while creating test request:', error);
        throw error;
    }
};

export const GetTestRequest = async (searchParams: SearchParameter) => {
    try {
        // Build query parameters properly, only including non-empty values
        const queryParams = new URLSearchParams();

        queryParams.append('page', searchParams.page.toString());
        queryParams.append('limit', searchParams.limit.toString());

        if (searchParams.start_date && searchParams.start_date.trim() !== '')
            queryParams.append('start_date', searchParams.start_date);

        if (searchParams.end_date && searchParams.end_date.trim() !== '')
            queryParams.append('end_date', searchParams.end_date);

        if (searchParams.priority !== undefined)
            queryParams.append('priority', searchParams.priority.toString());

        if (searchParams.status !== undefined)
            queryParams.append('status', searchParams.status.toString());

        if (searchParams.sort && searchParams.sort.trim() !== '')
            queryParams.append('sort', searchParams.sort);

        if (searchParams.search && searchParams.search.trim() !== '')
            queryParams.append('search', searchParams.search);

        const response = await api.get(`/test-requests?${queryParams}`);
        return response.data;
    } catch (error) {
        console.error('An error occurred while searching test requests:', error);
        throw error; // Re-throw to allow calling code to handle the error
    }
};

export const UpdateTestRequest = async (id: string, data: any) => {
    try {
        const response = await api.put(`/test-requests/${id}`, data);
        return response.data;
    } catch (error: any) {
        console.error('Error updating test request:', error);
        return {
            success: false,
            message: getApiErrorMessage(error, 'Cập nhật yêu cầu xét nghiệm thất bại')
        };
    }
};

export const GetTestRequestDetail = async (id: string) => {
    try {
        const response = await api.get(`/test-requests/${id}/details`);
        return response.data;
    } catch (error) {
        console.error('Error fetching test request details:', error);
        throw error;
    }
};

// Function to get patient information by patient code
export const GetPatientByCode = async (patientCode: string) => {
    try {
        const response = await api.get(`/patients/code/${patientCode}`);
        return {
            success: true,
            data: response.data.data
        };
    } catch (error: any) {
        console.error('Error fetching patient by code:', error);
        return {
            success: false,
            message: getApiErrorMessage(error, 'Không tìm thấy thông tin bệnh nhân')
        };
    }
};