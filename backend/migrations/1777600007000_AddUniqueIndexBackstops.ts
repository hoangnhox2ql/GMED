import { Db, MongoClient } from "mongodb";
import { MigrationInterface } from "mongo-migrate-ts";

/**
 * Adds the unique-index backstops that several check-then-create flows rely on
 * to be safe under concurrency. These fields declare `unique: true` at the
 * Mongoose schema level, but that index is only built when autoIndex is enabled
 * (off in production), so without this migration two concurrent requests can
 * insert duplicate codes (TOCTOU). With the unique index present, the rare race
 * surfaces as a clean duplicate-key (11000) error instead of corrupt data.
 */
type UniqueIndexDef = {
    collection: string;
    field: string;
    name: string;
};

const UNIQUE_INDEXES: UniqueIndexDef[] = [
    {
        collection: "testcatalogues",
        field: "test_catalogue_code",
        name: "testcatalogues_test_catalogue_code_unique_idx",
    },
    {
        collection: "testlists",
        field: "test_list_code",
        name: "testlists_test_list_code_unique_idx",
    },
    {
        collection: "sampletypes",
        field: "sample_type_code",
        name: "sampletypes_sample_type_code_unique_idx",
    },
    {
        collection: "sampletypes",
        field: "type_name",
        name: "sampletypes_type_name_unique_idx",
    },
];

const indexAlreadyPresent = async (
    db: Db,
    def: UniqueIndexDef
): Promise<boolean> => {
    const indexes = await db.collection(def.collection).indexes();
    const keys = JSON.stringify({ [def.field]: 1 });
    return indexes.some(
        (index) =>
            index.name === def.name || JSON.stringify(index.key) === keys
    );
};

const assertNoMissingValues = async (
    db: Db,
    collection: string,
    field: string
): Promise<void> => {
    const missing = await db.collection(collection).countDocuments({
        $or: [
            { [field]: { $exists: false } },
            { [field]: null },
            { [field]: "" },
        ],
    });
    if (missing > 0) {
        throw new Error(
            `Cannot create unique index on ${collection}.${field}: ${missing} document(s) have a missing or blank value. Backfill them before migrating.`
        );
    }
};

const assertNoDuplicateValues = async (
    db: Db,
    collection: string,
    field: string
): Promise<void> => {
    const duplicates = await db
        .collection(collection)
        .aggregate([
            { $match: { [field]: { $exists: true, $type: "string", $ne: "" } } },
            { $group: { _id: `$${field}`, count: { $sum: 1 } } },
            { $match: { count: { $gt: 1 } } },
            { $limit: 5 },
        ])
        .toArray();

    if (duplicates.length > 0) {
        const summary = duplicates
            .map((item) => `${String(item._id)} (${item.count})`)
            .join(", ");
        throw new Error(
            `Cannot create unique index on ${collection}.${field}: duplicate values found (${summary}). Resolve duplicates before migrating.`
        );
    }
};

export class AddUniqueIndexBackstops1777600007000
    implements MigrationInterface
{
    public async up(db: Db, _client: MongoClient): Promise<void> {
        // Preflight: fail loudly if existing data would violate the constraint.
        for (const def of UNIQUE_INDEXES) {
            await assertNoMissingValues(db, def.collection, def.field);
            await assertNoDuplicateValues(db, def.collection, def.field);
        }

        for (const def of UNIQUE_INDEXES) {
            if (await indexAlreadyPresent(db, def)) {
                continue;
            }
            await db
                .collection(def.collection)
                .createIndex({ [def.field]: 1 }, { name: def.name, unique: true });
        }
    }

    public async down(db: Db, _client: MongoClient): Promise<void> {
        for (const def of UNIQUE_INDEXES) {
            try {
                await db.collection(def.collection).dropIndex(def.name);
            } catch (error: any) {
                if (error?.codeName !== "IndexNotFound" && error?.code !== 27) {
                    throw error;
                }
            }
        }
    }
}
