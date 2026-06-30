import { Db, MongoClient } from "mongodb";
import { MigrationInterface } from "mongo-migrate-ts";

const TEST_INDEX_INDEXES = [
    {
        name: "testindices_code_unique_idx",
        keys: { test_index_code: 1 },
        options: { unique: true },
    },
    {
        name: "testindices_name_idx",
        keys: { index_name: 1 },
    },
    {
        name: "testindices_created_at_idx",
        keys: { created_at: -1 },
    },
] as const;

const TEST_LIST_INDEXES = [
    {
        name: "testlists_test_indices_test_index_id_idx",
        keys: { "test_indices.test_index_id": 1 },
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

const assertNoDuplicateTestIndexCodes = async (db: Db) => {
    const invalidCodeCount = await db.collection("testindices").countDocuments({
        $or: [
            { test_index_code: { $exists: false } },
            { test_index_code: null },
            { test_index_code: "" },
        ],
    });

    if (invalidCodeCount > 0) {
        throw new Error(
            `Cannot create unique test_index_code index: ${invalidCodeCount} TestIndex documents have missing or blank codes`
        );
    }

    const duplicates = await db
        .collection("testindices")
        .aggregate([
            {
                $group: {
                    _id: "$test_index_code",
                    count: { $sum: 1 },
                    ids: { $push: "$_id" },
                },
            },
            { $match: { count: { $gt: 1 } } },
            { $limit: 10 },
        ])
        .toArray();

    if (duplicates.length > 0) {
        const duplicateSummary = duplicates
            .map(
                (item) =>
                    `${item._id}: ${item.ids.map((id: unknown) => String(id)).join(", ")}`
            )
            .join("; ");
        throw new Error(
            `Cannot create unique test_index_code index: duplicate codes found (${duplicateSummary})`
        );
    }
};

export class AddTestIndexIndexes1777600002000 implements MigrationInterface {
    public async up(db: Db, _client: MongoClient): Promise<void> {
        await assertNoDuplicateTestIndexCodes(db);

        for (const definition of TEST_INDEX_INDEXES) {
            await db.collection("testindices").createIndex(definition.keys, {
                name: definition.name,
                ...(definition as any).options,
            });
        }

        for (const definition of TEST_LIST_INDEXES) {
            await db
                .collection("testlists")
                .createIndex(definition.keys, { name: definition.name });
        }
    }

    public async down(db: Db, _client: MongoClient): Promise<void> {
        for (const definition of TEST_INDEX_INDEXES) {
            await dropIndexIfExists(db, "testindices", definition.name);
        }

        for (const definition of TEST_LIST_INDEXES) {
            await dropIndexIfExists(db, "testlists", definition.name);
        }
    }
}
