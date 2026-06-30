import { Types } from "mongoose";

export interface INormalValues {
    man: string;
    woman: string;
    baby: string;
}

export interface ITestIndex {
    test_index_code: string;
    index_name: string;
    alias: string;
    created_at: Date;
    created_by: Types.ObjectId;
    updated_at: Date;
    updated_by: Types.ObjectId;
}