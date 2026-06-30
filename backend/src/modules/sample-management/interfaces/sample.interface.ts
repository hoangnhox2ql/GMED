import { Types } from "mongoose";

export interface ISample {
    sample_code: string;
    ordinal_number: number;
    sample_date?: Date;
    created_at: Date;
    created_by?: Types.ObjectId;
    updated_at: Date;
    updated_by?: Types.ObjectId;
    rack?: Types.ObjectId;
    sample_type: Types.ObjectId;
    devices?: Types.ObjectId[];
    test_result?: Types.ObjectId;
}
