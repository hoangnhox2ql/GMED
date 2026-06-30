import { Types } from "mongoose";

export interface IMedicalRecord {
  medical_record_code: string;
  diagnosis: string;
  allergies: string;
  created_at: Date;
  created_by: Types.ObjectId;
  updated_at: Date;
  updated_by: Types.ObjectId;
  patient_code: string;
}
