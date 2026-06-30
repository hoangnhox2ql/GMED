import { Types } from "mongoose";
import { IDoctorInfor } from "./appointment.interface";
import { IPatient } from "./patient.interface";
import { INormalValues } from "../../test-index/interfaces/test-index.interface";

export type IPatientInfor = Omit<
    IPatient,
    "medical_record" | "created_at" | "created_by" | "updated_at" | "updated_by"
> & { blood_pressure?: number; external_patient_code?: string };

export interface ITestExecution {
    ordinal_number: number;
    sample: Types.ObjectId;
    sample_code: string;
}

export interface ITestListDoc {
    test_list_name: string;
    test_list_code: string;
    status_logs: string[];
    status: number;
    test_list: Types.ObjectId;
    test_execution: ITestExecution[];
    near_appointment?: Date;
    far_appointment?: Date;
}

export interface ITestRequest {
    external_system_code?: string;
    test_request_code: string;
    request_date: Date;
    priority: number;
    doctor_infor: IDoctorInfor;
    patient_infor: IPatientInfor;
    status_logs: string[];
    status: number;
    created_at: Date;
    created_by?: Types.ObjectId;
    updated_at: Date;
    updated_by?: Types.ObjectId;
    test_lists: ITestListDoc[];
}

interface TestResultItem {
    lis_lab_indicator_id: string;
    lab_indicator_value?: string;
    range_age?: string;
    ranges?: {
        female?: string;
        male?: string;
        red?: string;
        blue?: string;
        yellow?: string;
        normal_values?: string;
    };
    unit: string;
    created_at?: Date;
}

export interface SampleDoc {
    sample_code: string;
    sample_type: string;
    sample_date: string;
    all_test_lists: string[];
    status_logs: string[];
}

export interface AnalysisDoc {
    sample_code: string;
    sample_type: string;
    sample_date: string;
    device_codes: string[];
    all_test_lists: string[];
    status_logs: string[];
}

interface TestResultDoc {
    test_list_name: string;
    sample_code: string;
    sample_type: string;
    test_result_id: string;
    status_logs: string[];
    created_at: Date;
    updated_at: Date;
    results: TestResultItem[];
}

export interface ITestRequestDoc {
    test_request: Omit<
        ITestRequest,
        "test_lists" | "created_at" | "created_by" | "updated_at" | "updated_by"
    > & { _id: Types.ObjectId };
    sample_collection: SampleDoc[];
    sample_analysis: AnalysisDoc[];
    test_results: TestResultDoc[];
}
