import { Types } from "mongoose";

export interface ITestList {
    test_list_code: string;
    test_list_parent?: Types.ObjectId;
    test_list_name: string;
    description?: string;
    status: boolean;
    created_at: Date;
    created_by: Types.ObjectId;
    updated_at: Date;
    updated_by: Types.ObjectId;
    sample_type?: Types.ObjectId;
    test_catalogue: Types.ObjectId[];
    test_indices: ITestIndexDoc[];
    far_appointment_days?: number;
    near_appointment_hours?: number;
}

export interface ITestIndexDoc {
    test_index_id: Types.ObjectId;
    test_index_code: string; // unique
    index_name: string;
    unit?: string;
    order: number;
    range_age?: string;
    ranges?: {
        female?: string;
        male?: string;
        red?: string;
        blue?: string;
        yellow?: string;
        normal_values?: string;
    };
}
