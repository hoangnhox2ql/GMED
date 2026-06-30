import { Types } from "mongoose";

export interface IKey {
    key_value?: string;
    key_hash?: string;
    key_prefix?: string;
    key_suffix?: string;
    status: number;
    exp: number;
    used_at?: Date;
    end_at?: Date;
    created_at: Date;
    updated_at: Date;
    created_by?: Types.ObjectId;
    updated_by?: Types.ObjectId;
    assigned_workstation?: Types.ObjectId;
}
