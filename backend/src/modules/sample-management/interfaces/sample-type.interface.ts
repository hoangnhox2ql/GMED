import { Types } from "mongoose";

export interface ISampleType {
    sample_type_code: string;
    type_name: string;
    storage_conditions: string;
    created_at: Date;
    updated_at: Date;
    created_by?: Types.ObjectId;
    updated_by?: Types.ObjectId;
}