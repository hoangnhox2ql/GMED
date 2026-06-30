import { model, Schema } from "mongoose";
import { ITestList, ITestIndexDoc } from "../interfaces/test-list.interface";
import sequencePlugin from "../../../utils/sequence-plugin";

const testIndexDocSchema = new Schema<ITestIndexDoc>(
    {
        test_index_id: {
            type: Schema.Types.ObjectId,
            ref: "TestIndex",
            required: [true, "Test index ID is required"],
        },
        test_index_code: {
            type: String,
            required: [true, "Test index code is required"],
        },
        index_name: {
            type: String,
            required: [true, "Index name is required"],
        },
        unit: { type: String },
        order: {
            type: Number,
            required: [true, "Order is required"],
            default: 1,
        },
        range_age: { type: String },
        ranges: {
            type: {
                female: { type: String },
                male: { type: String },
                red: { type: String },
                blue: { type: String },
                yellow: { type: String },
                normal_values: { type: String },
            },
            _id: false,
        },
    },
    { _id: false }
);

const testListSchema = new Schema<ITestList>(
    {
        test_list_code: {
            type: String,
            unique: true,
        },
        test_list_parent: { type: Schema.Types.ObjectId, ref: "TestList" },
        test_list_name: {
            type: String,
            required: [true, "Test list name is required"],
        },
        description: {
            type: String,
        },
        status: { type: Boolean, default: true },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
        sample_type: {
            type: Schema.Types.ObjectId,
            ref: "SampleType",
        },
        test_catalogue: [{ type: Schema.Types.ObjectId, ref: "TestCatalogue" }],
        test_indices: [testIndexDocSchema],
        far_appointment_days: {
            type: Number,
        },
        near_appointment_hours: {
            type: Number,
        },
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

testListSchema.index({ status: 1, test_list_name: 1 });
testListSchema.index({ status: 1, test_list_code: 1 });
testListSchema.index({ sample_type: 1, status: 1 });
testListSchema.index({ test_catalogue: 1, status: 1 });
testListSchema.index({ created_at: -1 });
testListSchema.index(
    { "test_indices.test_index_id": 1 },
    { name: "testlists_test_indices_test_index_id_idx" }
);

testListSchema.plugin(sequencePlugin, {
    fields: {
        test_list_code: {
            prefix: "TL",
            startWith: "100000001",
        },
    },
});

export const TestListModel = model<ITestList>("TestList", testListSchema);
