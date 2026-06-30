import { Schema, model } from "mongoose";
import { ITestCatalogue } from "../interfaces/test-catalogue.interface";
import dynamicSequencePlugin from "../../../utils/dynamic-sequence-plugin";

const testCatalogueSchema = new Schema<ITestCatalogue>(
  {
    test_catalogue_code: { type: String, unique: true },
    test_catalogue_name: {
      type: String,
      required: [true, "Test Catalogue Name is required"],
    },
    description: {
      type: String,
    },
    status: { type: Boolean, default: true },
    created_by: { type: Schema.Types.ObjectId, ref: "User" },
    updated_by: { type: Schema.Types.ObjectId, ref: "User" },
    test_lists: [{ type: Schema.Types.ObjectId, ref: "TestList" }],
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  }
);

testCatalogueSchema.index({ status: 1, test_catalogue_name: 1 });
testCatalogueSchema.index({ status: 1, test_catalogue_code: 1 });
testCatalogueSchema.index({ created_at: -1 });

// Apply the dynamic sequence plugin to automatically generate test_catalogue_code
// The code format will be: {prefix}_{sequence}
// Example: If categoryPrefix in system config is "CAT", the code will be like "CAT_00001"
// If no config is found, it will fall back to "TC" prefix (e.g., "TC_00001")
testCatalogueSchema.plugin(dynamicSequencePlugin, {
  fields: {
    test_catalogue_code: {
      prefix: "TC",
      format: "00001", // Starting sequence number with proper format (e.g., 00001, 00002, etc.)
      useDynamicPrefix: true, // Enable dynamic prefix from system configuration
    },
  },
});

export const TestCatalogueModel = model<ITestCatalogue>(
  "TestCatalogue",
  testCatalogueSchema
);
