import { Db, MongoClient } from "mongodb";
import { MigrationInterface } from "mongo-migrate-ts";

const TEST_LIST_INDEXES = [
    {
        name: "testlists_status_name_idx",
        keys: { status: 1, test_list_name: 1 },
    },
    {
        name: "testlists_status_code_idx",
        keys: { status: 1, test_list_code: 1 },
    },
    {
        name: "testlists_sample_type_status_idx",
        keys: { sample_type: 1, status: 1 },
    },
    {
        name: "testlists_catalogue_status_idx",
        keys: { test_catalogue: 1, status: 1 },
    },
    {
        name: "testlists_created_at_idx",
        keys: { created_at: -1 },
    },
] as const;

const TEST_CATALOGUE_INDEXES = [
    {
        name: "testcatalogues_status_name_idx",
        keys: { status: 1, test_catalogue_name: 1 },
    },
    {
        name: "testcatalogues_status_code_idx",
        keys: { status: 1, test_catalogue_code: 1 },
    },
    {
        name: "testcatalogues_created_at_idx",
        keys: { created_at: -1 },
    },
] as const;

const dropIndexIfExists = async (db: Db, collection: string, indexName: string) => {
    try {
        await db.collection(collection).dropIndex(indexName);
    } catch (error: any) {
        if (error?.codeName !== "IndexNotFound" && error?.code !== 27) {
            throw error;
        }
    }
};

export class AddCategoryManagementIndexes1777600000000
    implements MigrationInterface
{
    public async up(db: Db, _client: MongoClient): Promise<void> {
        for (const definition of TEST_LIST_INDEXES) {
            await db
                .collection("testlists")
                .createIndex(definition.keys, { name: definition.name });
        }

        for (const definition of TEST_CATALOGUE_INDEXES) {
            await db
                .collection("testcatalogues")
                .createIndex(definition.keys, { name: definition.name });
        }
    }

    public async down(db: Db, _client: MongoClient): Promise<void> {
        for (const definition of TEST_LIST_INDEXES) {
            await dropIndexIfExists(db, "testlists", definition.name);
        }

        for (const definition of TEST_CATALOGUE_INDEXES) {
            await dropIndexIfExists(db, "testcatalogues", definition.name);
        }
    }
}
