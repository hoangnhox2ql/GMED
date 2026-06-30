import { Db, MongoClient } from "mongodb";
import { MigrationInterface } from "mongo-migrate-ts";

const SAMPLE_INDEXES = [
    {
        name: "samples_sample_type_created_at_idx",
        keys: { sample_type: 1, created_at: -1 },
    },
    {
        name: "samples_sample_date_idx",
        keys: { sample_date: 1 },
    },
    {
        name: "samples_updated_at_idx",
        keys: { updated_at: 1 },
    },
    {
        name: "samples_devices_idx",
        keys: { devices: 1 },
    },
] as const;

const TEST_REQUEST_INDEXES = [
    {
        name: "testrequests_test_lists_status_priority_created_idx",
        keys: { "test_lists.status": 1, priority: -1, created_at: -1 },
    },
    {
        name: "testrequests_test_execution_sample_idx",
        keys: { "test_lists.test_execution.sample": 1 },
    },
    {
        name: "testrequests_test_execution_sample_code_idx",
        keys: { "test_lists.test_execution.sample_code": 1 },
    },
    {
        name: "testrequests_patient_code_idx",
        keys: { "patient_infor.patient_code": 1 },
    },
] as const;

const dropIndexIfExists = async (
    db: Db,
    collection: string,
    indexName: string
) => {
    try {
        await db.collection(collection).dropIndex(indexName);
    } catch (error: any) {
        if (error?.codeName !== "IndexNotFound" && error?.code !== 27) {
            throw error;
        }
    }
};

export class AddSampleManagementIndexes1777600001000
    implements MigrationInterface
{
    public async up(db: Db, _client: MongoClient): Promise<void> {
        for (const definition of SAMPLE_INDEXES) {
            await db
                .collection("samples")
                .createIndex(definition.keys, { name: definition.name });
        }

        for (const definition of TEST_REQUEST_INDEXES) {
            await db
                .collection("testrequests")
                .createIndex(definition.keys, { name: definition.name });
        }
    }

    public async down(db: Db, _client: MongoClient): Promise<void> {
        for (const definition of SAMPLE_INDEXES) {
            await dropIndexIfExists(db, "samples", definition.name);
        }

        for (const definition of TEST_REQUEST_INDEXES) {
            await dropIndexIfExists(db, "testrequests", definition.name);
        }
    }
}
