export interface PatientInfo {
    patient_code?: string;
    patient_name: string;
    dob: string;
    gender: number;
    address: string;
    phone: string;
    weight?: number;
    height?: number;
    blood_pressure?: number | string;
    insurance_info?: string;
}

export interface TestList {
    _id: string;
    test_list_name: string;
    status_logs: string[];
    status: number;
}

export interface Sample {
    _id: string;
    sample_code: string;
    sample_id: string;
    priority: number;
    test_request_code: string;
    sample_type_id: string;
    sample_type_name: string;
    test_lists: TestList[];
    diagnosis: string;
    test_request_id: string;
    sample_date: string | null;
    created_at: string;
    patient_infor: PatientInfo;
    near_appointment: string | null;
    far_appointment: string | null;
}

export interface FlattenedSample {
    _id: string; // sample_id + test_list_id
    sample_id: string;
    test_list_id: string;
    sample_code: string;
    sample_type_id: string;
    sample_type_name: string;
    test_request_code: string;
    test_request_id: string;
    sample_date: string | null;
    created_at: string;
    patient_infor: PatientInfo;
    near_appointment: string | null;
    far_appointment: string | null;
    diagnosis: string;
    priority: number;
    test_list_name: string;
    test_list_status: number;
    test_list_status_logs: string[];
}

export interface ApiResponse {
    page: number;
    limit: number;
    total: number;
    pages: number;
    data: Sample[];
}

export interface TestRequestDetails {
    test_request: {
        _id: string;
        priority: number;
        doctor_infor: {
            doctor_name: string;
            department: string;
            diagnostic: string;
        };
        patient_infor: PatientInfo;
        status_logs: string[];
        status: number;
        request_date: string;
        test_request_code: string;
        sample_code: string;
        sample_id: string;
    };
    test_results: Array<{
        test_list_name: string;
        test_result_id: string | null;
        near_appointment: string | null;
        far_appointment: string | null;
        status_logs: string[];
        status: number;
        results: Array<{
            lis_lab_indicator_id: string;
            lab_indicator_value: any;
            device_lab_indicator_value: any;
            ranges: {
                female: string;
                male: string;
                normal_values: string;
            };
            unit: string;
            order: number;
            range_age: string;
            created_at: string | null;
            updated_at: string | null;
            entered_by: any;
            reviewed_by: any;
            status?: boolean;
        }>;
    }>;
}
