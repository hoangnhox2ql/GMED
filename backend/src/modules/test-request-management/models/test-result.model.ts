import { Schema, model } from "mongoose";
import { ITestResult, IResult } from "../interfaces/test-result.interface";
import sequencePlugin from "../../../utils/sequence-plugin";
import { TestResultStatus } from "../../../enums/test-result.enum";

const resultSchema = new Schema<IResult>(
    {
        lis_lab_indicator_id: {
            type: String,
            required: [true, "LIS lab indicator id is required"],
        },
        lab_indicator_value: {
            type: String,
            required: [true, "Lab indicator value is required"],
        },
        status: {
            type: Boolean,
            default: false,
        },
        entered_by: { type: Schema.Types.ObjectId, ref: "User" },
        reviewed_by: { type: Schema.Types.ObjectId, ref: "User" },
        entered_at: { type: Date },
        reviewed_at: { type: Date },
    },
    { _id: false }
);

const testResultSchema = new Schema<ITestResult>(
    {
        test_result_code: {
            type: String,
            unique: true,
        },
        sample_code: {
            type: String,
            unique: true,
            required: [true, "Sample code is required"],
        },
        status_logs: [
            {
                type: String,
            },
        ],
        status: {
            type: Number,
            enum: Object.values(TestResultStatus),
            default: TestResultStatus.IN_REVIEW,
        },
        device_value: [resultSchema],
        result_value: [resultSchema],
        ordinal_number: {
            type: Number,
            default: 1,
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

testResultSchema.plugin(sequencePlugin, {
    fields: {
        test_result_code: {
            prefix: "TRS",
            startWith: "100000001",
        },
    },
});

testResultSchema.index({ status: 1, created_at: -1 });
testResultSchema.index({ "result_value.lis_lab_indicator_id": 1 });
testResultSchema.index({ "device_value.lis_lab_indicator_id": 1 });

export const TestResultModel = model<ITestResult>(
    "TestResult",
    testResultSchema
);
