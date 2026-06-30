export interface TestResultItem {
    test_request_id: string;
    sample_id: string;
    test_request_code: string;
    status_logs: string[];
    sample_code: string;
    sample_type: string;
    sample_date: string;
    priority: number;
}

export interface CompletedTestsResponse {
    total: number;
    data: TestResultItem[];
}

export interface NormalValues {
    man?: string;
    woman?: string;
    baby?: string;
}

export interface LabIndicatorResult {
    lis_lab_indicator_id: string;
    lab_indicator_value: string;
    normal_values: NormalValues;
    unit: string;
    status: boolean;
    created_at: string;
    updated_at: string;
}

export interface TestResult {
    test_list_name: string;
    test_result_id: string;
    results: LabIndicatorResult[];
}

export interface PatientInfo {
    patient_name: string;
    dob: string;
    gender: number;
    address: string;
    phone: string;
    insurance_info: string;
}

export interface DoctorInfo {
    doctor_name: string;
    department: string;
    doctoral_degree: string;
    diagnostic: string;
}

export interface TestRequest {
    _id: string;
    request_date: string;
    priority: number;
    doctor_infor: DoctorInfo;
    patient_infor: PatientInfo;
    status_logs: string[];
    status: number;
    test_request_code: string;
}

export interface TestDetailsResponse {
    data: {
        test_request: TestRequest;
        test_results: TestResult[];
    };
}

export interface FormattedTestResult {
    name: string;
    value: string;
    range: string;
    unit: string;
    group: string;
    approved: boolean;
    lis_lab_indicator_id: string;
    test_result_id: string;
}

export interface LabIndicatorUpdatePayload {
    lis_lab_indicator_id: string;
    lab_indicator_value: string;
    status: boolean;
}

export interface NewTestResultPayload {
    sample_code: string;
    result_value: {
        lis_lab_indicator_id: string;
        lab_indicator_value: string;
        status: boolean;
    }[];
}

export interface FilterConfig {
    key: string;
    value: any;
    setValue: (value: any) => void;
    options: any[];
    placeholder: string;
    type?: string;
} 