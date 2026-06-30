import { Types } from "mongoose";

export interface IResult {
    lis_lab_indicator_id: string;
    lab_indicator_value: string;
    status: boolean;
    entered_by?: Types.ObjectId;
    reviewed_by?: Types.ObjectId;
    entered_at?: Date;
    reviewed_at?: Date;
}

export interface ITestResult {
    test_result_code: string;
    sample_code: string;
    device_value: IResult[];
    result_value: IResult[];
    ordinal_number: number;
    status: number;
    status_logs: string[];
    created_at: Date;
    updated_at?: Date;
    created_by: Types.ObjectId;
    updated_by?: Types.ObjectId;
}
