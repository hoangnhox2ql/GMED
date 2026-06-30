import { Types } from "mongoose";

export interface IWorkstation {
    name: string;
    workstation_link: string;
    status: number;
    created_at: Date;
    updated_at: Date;
    created_by?: Types.ObjectId;
    updated_by?: Types.ObjectId;
    key: Types.ObjectId;
    devices: Types.ObjectId[];
}
