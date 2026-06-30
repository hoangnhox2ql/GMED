import { model, Schema } from "mongoose";
import { ITestIndex } from "../interfaces/test-index.interface";

const testIndexSchema = new Schema<ITestIndex>(
    {
        test_index_code: {
            type: String,
            required: [true, "Index code is required"],
        },
        index_name: {
            type: String,
            required: [true, "Index name is required"],
        },
        alias: { type: String },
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

testIndexSchema.index(
    { test_index_code: 1 },
    { unique: true, name: "testindices_code_unique_idx" }
);
testIndexSchema.index({ index_name: 1 }, { name: "testindices_name_idx" });
testIndexSchema.index({ created_at: -1 }, { name: "testindices_created_at_idx" });

export const TestIndexModel = model<ITestIndex>("TestIndex", testIndexSchema);
