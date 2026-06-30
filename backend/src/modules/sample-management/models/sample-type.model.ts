import { Schema, model } from "mongoose";
import { ISampleType } from "../interfaces/sample-type.interface";

const sampleTypeSchema = new Schema<ISampleType>(
    {
        sample_type_code: {
            type: String,
            required: [true, "Sample type code is required"],
            unique: true,
        },
        type_name: {
            type: String,
            required: [true, "Type name is required"],
            unique: true,
        },
        storage_conditions: {
            type: String,
            required: [true, "Storage conditions are required"],
        },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

export const SampleTypeModel = model<ISampleType>(
    "SampleType",
    sampleTypeSchema
);
