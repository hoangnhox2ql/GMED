import { Types } from "mongoose";

export interface IRack {
    rack_code: string;
    first_position: number;
    last_position: number;
    position_total: number;
    position_used: number;
    created_at: Date;
    updated_at: Date;
    created_by?: Types.ObjectId;
    updated_by?: Types.ObjectId;
    device: Types.ObjectId;
}
