import { format } from 'date-fns';
import { api } from '../../../modules/admin/api/api';
import {
    ApiResponse,
    TestRequestDetails,
    Sample,
    TestList,
    FlattenedSample
} from '../../(main)/test_list/type';

// Interface for sample filters
export interface SampleFilters {
    start_date?: string;
    end_date?: string;
    sort?: string;
    search?: string;
    sample_code?: string;
    patient_code?: string;
    canceled?: boolean;
    status?: number;
}

// Interface for appointment data
export interface AppointmentData {
    near_appointment?: string | null;
    far_appointment?: string | null;
}

// Interface for sample actions
export interface SampleActionPayload {
    sample_id: string;
    test_request_id: string;
}

/**
 * Fetch samples with pagination and filters
 */
export const fetchSamples = async (
    page: number = 1,
    limit: number = 10,
    filters: SampleFilters = {}
): Promise<{ data: FlattenedSample[]; total: number }> => {
    const formattedFilters: any = {
        ...filters,
    };

    if (filters.start_date) {
        formattedFilters.start_date = format(new Date(filters.start_date), 'yyyy-MM-dd HH:mm:ss');
    }
    if (filters.end_date) {
        formattedFilters.end_date = format(new Date(filters.end_date), 'yyyy-MM-dd HH:mm:ss');
    }

    // Handle canceled status
    if (filters.canceled) {
        formattedFilters.status = 9; // TestRequestTestListStatus.CANCELED
    }

    const searchParams: any = {
        page,
        limit,
        ...formattedFilters
    };

    // Remove undefined and empty values
    Object.keys(searchParams).forEach(key => {
        if (searchParams[key] === undefined || searchParams[key] === '' || searchParams[key] === false) {
            delete searchParams[key];
        }
    });

    console.log('Search params being sent to API:', searchParams);

    // Build query string - convert all values to string
    const queryParams: Record<string, string> = {};
    Object.keys(searchParams).forEach(key => {
        queryParams[key] = String(searchParams[key]);
    });

    const queryString = new URLSearchParams(queryParams).toString();
    const url = `/samples?${queryString}`;

    const response = await api.get<ApiResponse>(url);

    // Flatten the data structure
    const flattenedData: FlattenedSample[] = [];

    response.data.data.forEach((sample: Sample) => {
        if (sample.test_lists && sample.test_lists.length > 0) {
            sample.test_lists.forEach((testList: TestList) => {
                flattenedData.push({
                    _id: `${sample._id}_${testList._id}`, // Unique identifier
                    sample_id: sample._id,
                    test_list_id: testList._id,
                    sample_code: sample.sample_code,
                    sample_type_id: sample.sample_type_id,
                    sample_type_name: sample.sample_type_name,
                    test_request_code: sample.test_request_code,
                    test_request_id: sample.test_request_id,
                    sample_date: sample.sample_date,
                    created_at: sample.created_at,
                    patient_infor: sample.patient_infor,
                    near_appointment: sample.near_appointment,
                    far_appointment: sample.far_appointment,
                    diagnosis: sample.diagnosis,
                    priority: sample.priority,
                    // Test list specific fields
                    test_list_name: testList.test_list_name,
                    test_list_status: testList.status,
                    test_list_status_logs: testList.status_logs
                });
            });
        } else {
            // If no test_lists, still create a row but with empty test list data
            flattenedData.push({
                _id: `${sample._id}_no_test`,
                sample_id: sample._id,
                test_list_id: '',
                sample_code: sample.sample_code,
                sample_type_id: sample.sample_type_id,
                sample_type_name: sample.sample_type_name,
                test_request_code: sample.test_request_code,
                test_request_id: sample.test_request_id,
                sample_date: sample.sample_date,
                created_at: sample.created_at,
                patient_infor: sample.patient_infor,
                near_appointment: sample.near_appointment,
                far_appointment: sample.far_appointment,
                diagnosis: sample.diagnosis,
                priority: sample.priority,
                // Test list specific fields
                test_list_name: 'Không có dịch vụ',
                test_list_status: 0,
                test_list_status_logs: []
            });
        }
    });

    return {
        data: flattenedData,
        total: response.data.total
    };
};

/**
 * Fetch test request details by sample code
 */
export const fetchTestRequestDetails = async (sampleCode: string): Promise<TestRequestDetails> => {
    const response = await api.get<{ data: TestRequestDetails }>(`/test-requests/sample/${sampleCode}`);
    return response.data.data;
};

/**
 * Cancel a sample
 */
export const cancelSample = async (payload: SampleActionPayload): Promise<void> => {
    await api.post('/samples/cancel', payload);
};

/**
 * Record a sample
 */
export const recordSample = async (payload: SampleActionPayload): Promise<void> => {
    await api.post('/samples/record', payload);
};

/**
 * Update appointment for a sample
 */
export const updateAppointment = async (
    sampleId: string,
    testRequestId: string,
    appointmentData: AppointmentData
): Promise<void> => {
    const payload = {
        sample_id: sampleId,
        test_request_id: testRequestId,
        ...appointmentData
    };

    await api.post('/samples/update-appointment', payload);
};

/**
 * Export test request as DOC file
 */
export const exportTestRequest = async (testRequestId: string): Promise<Blob> => {
    const response = await api.get(`/test-requests/${testRequestId}/export?format=doc`, {
        responseType: 'blob'
    });
    return response.data;
};

/**
 * Helper function to download exported file
 */
export const downloadExportedFile = (blob: Blob, sampleCode: string): void => {
    // Tạo URL để tải xuống file
    const url = window.URL.createObjectURL(new Blob([blob]));
    const link = document.createElement('a');
    link.href = url;

    // Tạo tên file với mã mẫu và ngày tạo
    const fileName = `BaoCao_${sampleCode}_${format(new Date(), 'ddMMyyyy_HHmmss')}.doc`;
    link.setAttribute('download', fileName);

    // Trigger download
    document.body.appendChild(link);
    link.click();

    // Cleanup
    link.remove();
    window.URL.revokeObjectURL(url);
};
