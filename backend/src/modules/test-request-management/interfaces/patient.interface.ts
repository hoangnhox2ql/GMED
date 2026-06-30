import { Types } from "mongoose";

export interface IPatient {
    patient_code: string;
    external_patient_code?: string;
    patient_name: string;
    dob: Date;
    gender: number;
    address?: string;
    phone?: string;
    height?: number;
    weight?: number;
    insurance_info?: string;
    medical_record: Types.ObjectId[];
    created_at: Date;
    created_by?: Types.ObjectId;
    updated_at: Date;
    updated_by?: Types.ObjectId;
}
