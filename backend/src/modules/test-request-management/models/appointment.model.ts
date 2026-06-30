import { Schema, model } from "mongoose";
import {
    IAppointment,
    IDoctorInfor,
} from "../interfaces/appointment.interface";

const doctorInforSchema = new Schema<IDoctorInfor>(
    {
        doctor_name: { type: String, required: [true, "Doctor name is required"] },
        department: {
            type: String,
            required: [true, "Department is required"],
        },
        doctoral_degree: {
            type: String,
            required: [true, "Doctoral degree is required"],
        },
    },
    { _id: false }
);

const appointmentSchema = new Schema<IAppointment>(
    {
        doctor_infor: { type: doctorInforSchema, required: true },
        appointment_time: {
            type: Date,
            required: [true, "Appointment time is required"],
        },
        appointment_date: {
            type: Date,
            required: [true, "Appointment date is required"],
        },
        status: { type: String, required: [true, "Status is required"] },
        medical_record_code: {
            type: String,
            required: [true, "Medical record code is required"],
        },
        test_request_code: [
            { type: String, required: [true, "Test request code is required"] },
        ],
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

appointmentSchema.virtual("medical_record", {
    ref: "MedicalRecord",
    localField: "medical_record_code",
    foreignField: "medical_record_code",
    justOne: true,
});

appointmentSchema.virtual("test_requests", {
    ref: "TestRequest",
    localField: "test_request_code",
    foreignField: "test_request_code",
    justOne: false,
});

appointmentSchema.index({ medical_record_code: 1 });
appointmentSchema.index({ test_request_code: 1 });
appointmentSchema.index({ appointment_date: 1, status: 1 });

export const AppointmentModel = model<IAppointment>(
    "Appointment",
    appointmentSchema
);
