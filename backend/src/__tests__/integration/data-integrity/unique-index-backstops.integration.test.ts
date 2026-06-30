import mongoose from "mongoose";

import { validateEnv } from "../../../config/env.config";
import { TestCatalogueModel } from "../../../modules/category-management/models/test-catalogue.model";
import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { SampleTypeModel } from "../../../modules/sample-management/models/sample-type.model";

const env = validateEnv()!;
const runId = `uniqidx_${Date.now()}`;

/**
 * Inserting straight through the native collection bypasses the service-level
 * find()-check, reproducing the concurrent (TOCTOU) path. The unique index must
 * reject the second insert with a duplicate-key error (11000), which is what
 * protects the check-then-create flows from corruption under load.
 */
describe("unique index backstops (concurrency safety)", () => {
    beforeAll(async () => {
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(env.MONGO_DB_URI);
        }
        // Build the schema-declared unique indexes regardless of autoIndex.
        await TestCatalogueModel.createIndexes();
        await TestListModel.createIndexes();
        await SampleTypeModel.createIndexes();
    });

    afterAll(async () => {
        const re = new RegExp(`^${runId}`);
        await TestCatalogueModel.collection.deleteMany({ test_catalogue_code: re });
        await TestListModel.collection.deleteMany({ test_list_code: re });
        await SampleTypeModel.collection.deleteMany({ sample_type_code: re });
        await mongoose.disconnect();
    });

    it("rejects a duplicate test_catalogue_code at the database level", async () => {
        const code = `${runId}_cat`;
        await TestCatalogueModel.collection.insertOne({
            test_catalogue_code: code,
            test_catalogue_name: "A",
            status: true,
        });

        await expect(
            TestCatalogueModel.collection.insertOne({
                test_catalogue_code: code,
                test_catalogue_name: "B",
                status: true,
            })
        ).rejects.toMatchObject({ code: 11000 });
    });

    it("rejects a duplicate test_list_code at the database level", async () => {
        const code = `${runId}_list`;
        await TestListModel.collection.insertOne({
            test_list_code: code,
            test_list_name: "A",
            status: true,
        });

        await expect(
            TestListModel.collection.insertOne({
                test_list_code: code,
                test_list_name: "B",
                status: true,
            })
        ).rejects.toMatchObject({ code: 11000 });
    });

    it("rejects a duplicate sample_type_code at the database level", async () => {
        const code = `${runId}_st`;
        await SampleTypeModel.collection.insertOne({
            sample_type_code: code,
            type_name: `${runId}_tn_a`,
            storage_conditions: "x",
        });

        await expect(
            SampleTypeModel.collection.insertOne({
                sample_type_code: code,
                type_name: `${runId}_tn_b`,
                storage_conditions: "x",
            })
        ).rejects.toMatchObject({ code: 11000 });
    });

    it("rejects a duplicate sample type type_name at the database level", async () => {
        const typeName = `${runId}_typename`;
        await SampleTypeModel.collection.insertOne({
            sample_type_code: `${runId}_stc1`,
            type_name: typeName,
            storage_conditions: "x",
        });

        await expect(
            SampleTypeModel.collection.insertOne({
                sample_type_code: `${runId}_stc2`,
                type_name: typeName,
                storage_conditions: "x",
            })
        ).rejects.toMatchObject({ code: 11000 });
    });
});
