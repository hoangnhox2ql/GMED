import { Schema, model } from "mongoose";
import { IMedicalRecord } from "../interfaces/medical-record.interface";
import { PatientModel } from "./patient.model";

const medicalRecordSchema = new Schema<IMedicalRecord>(
    {
        medical_record_code: {
            type: String,
            required: [true, "Medical record code is required"],
            unique: true,
        },
        diagnosis: { type: String, required: [true, "Diagnosis is required"] },
        allergies: { type: String, required: [true, "Allergies is required"] },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
        patient_code: {
            type: String,
            required: [true, "Patient code is required"],
        },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

medicalRecordSchema.virtual("patient", {
    ref: "Patient",
    localField: "patient_code",
    foreignField: "patient_code",
    justOne: true,
});

medicalRecordSchema.index({ patient_code: 1 });
medicalRecordSchema.index({ created_at: -1 });

export const MedicalRecordModel = model<IMedicalRecord>(
    "MedicalRecord",
    medicalRecordSchema
);
