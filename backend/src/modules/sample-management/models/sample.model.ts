import { Schema, model } from "mongoose";

import sequencePlugin from "../../../utils/sequence-plugin";

import { ISample } from "../interfaces/sample.interface";

const sampleSchema = new Schema<ISample>(
    {
        sample_code: {
            type: String,
            unique: true,
        },
        ordinal_number: {
            type: Number,
            default: 1,
        },
        sample_date: {
            type: Date,
        },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
        rack: { type: Schema.Types.ObjectId, ref: "Rack" },
        sample_type: {
            type: Schema.Types.ObjectId,
            ref: "SampleType",
        },
        devices: [
            {
                type: Schema.Types.ObjectId,
                ref: "Device",
            },
        ],
        test_result: {
            type: Schema.Types.ObjectId,
            ref: "TestResult",
        },
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

sampleSchema.index({ sample_type: 1, created_at: -1 });
sampleSchema.index({ sample_date: 1 });
sampleSchema.index({ updated_at: 1 });
sampleSchema.index({ devices: 1 });

sampleSchema.plugin(sequencePlugin, {
    fields: {
        sample_code: {
            prefix: "",
            startWith: "100000001",
        },
    },
});

export const SampleModel = model<ISample>("Sample", sampleSchema);
