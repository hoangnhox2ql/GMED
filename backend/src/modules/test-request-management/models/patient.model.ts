import { Schema, model } from "mongoose";
import { IPatient } from "../interfaces/patient.interface";
import { Gender } from "../../../enums/gender.enum";
import sequencePlugin from "../../../utils/sequence-plugin";

const patientSchema = new Schema<IPatient>(
    {
        patient_code: {
            type: String,
            unique: true,
        },
        external_patient_code: {
            type: String,
        },
        patient_name: {
            type: String,
            required: [true, "Tên bệnh nhân là bắt buộc!"],
        },
        dob: { type: Date, required: [true, "Ngày sinh là bắt buộc!"] },
        gender: {
            type: Number,
            enum: Object.values(Gender),
            required: [true, "Giới tính là bắt buộc!"],
        },
        address: { type: String },
        phone: { type: String },
        height: { type: Number },
        weight: { type: Number },
        insurance_info: { type: String },
        medical_record: [
            {
                type: Schema.Types.ObjectId,
                ref: "MedicalRecord",
            },
        ],
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
    },
    {
        timestamps: true,
    }
);

patientSchema.index(
    { external_patient_code: 1 },
    {
        sparse: true,
        name: "patients_external_patient_code_idx",
    }
);

patientSchema.plugin(sequencePlugin, {
    fields: {
        patient_code: {
            prefix: "PT",
            startWith: "100000001",
        },
    },
});

export const PatientModel = model<IPatient>("Patient", patientSchema);
