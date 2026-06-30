import { Db, MongoClient } from "mongodb";
import { MigrationInterface } from "mongo-migrate-ts";

type IndexDefinition = {
    collection: string;
    name: string;
    keys: Record<string, 1 | -1>;
    options?: Record<string, unknown>;
};

const INDEXES: IndexDefinition[] = [
    {
        collection: "patients",
        name: "patients_patient_code_unique_idx",
        keys: { patient_code: 1 },
        options: { unique: true },
    },
    {
        collection: "patients",
        name: "patients_external_patient_code_idx",
        keys: { external_patient_code: 1 },
        options: { sparse: true },
    },
    {
        collection: "testrequests",
        name: "testrequests_code_unique_idx",
        keys: { test_request_code: 1 },
        options: { unique: true },
    },
    {
        collection: "testrequests",
        name: "testrequests_status_priority_request_date_idx",
        keys: { status: 1, priority: -1, request_date: 1 },
    },
    {
        collection: "testrequests",
        name: "testrequests_test_list_status_idx",
        keys: { "test_lists.test_list": 1, "test_lists.status": 1 },
    },
    {
        collection: "testrequests",
        name: "testrequests_sample_code_status_idx",
        keys: {
            "test_lists.test_execution.sample_code": 1,
            "test_lists.status": 1,
        },
    },
    {
        collection: "testrequests",
        name: "testrequests_patient_code_idx",
        keys: { "patient_infor.patient_code": 1 },
    },
    {
        collection: "testresults",
        name: "testresults_code_unique_idx",
        keys: { test_result_code: 1 },
        options: { unique: true },
    },
    {
        collection: "testresults",
        name: "testresults_sample_code_unique_idx",
        keys: { sample_code: 1 },
        options: { unique: true },
    },
    {
        collection: "testresults",
        name: "testresults_status_created_at_idx",
        keys: { status: 1, created_at: -1 },
    },
    {
        collection: "medicalrecords",
        name: "medicalrecords_code_unique_idx",
        keys: { medical_record_code: 1 },
        options: { unique: true },
    },
    {
        collection: "medicalrecords",
        name: "medicalrecords_patient_code_idx",
        keys: { patient_code: 1 },
    },
    {
        collection: "appointments",
        name: "appointments_medical_record_code_idx",
        keys: { medical_record_code: 1 },
    },
    {
        collection: "appointments",
        name: "appointments_test_request_code_idx",
        keys: { test_request_code: 1 },
    },
    {
        collection: "samples",
        name: "samples_sample_code_unique_idx",
        keys: { sample_code: 1 },
        options: { unique: true },
    },
    {
        collection: "samples",
        name: "samples_sample_date_idx",
        keys: { sample_date: 1 },
    },
    {
        collection: "hisreplaynonces",
        name: "his_replay_nonces_client_nonce_unique_idx",
        keys: { client_id: 1, nonce: 1 },
        options: { unique: true },
    },
    {
        collection: "hisreplaynonces",
        name: "his_replay_nonces_expires_at_ttl_idx",
        keys: { expires_at: 1 },
        options: { expireAfterSeconds: 0 },
    },
];

const UNIQUE_FIELD_PREFLIGHTS = [
    { collection: "patients", field: "patient_code" },
    { collection: "testrequests", field: "test_request_code" },
    { collection: "testresults", field: "test_result_code" },
    { collection: "testresults", field: "sample_code" },
    { collection: "medicalrecords", field: "medical_record_code" },
    { collection: "samples", field: "sample_code" },
] as const;

const sameKeys = (
    left: Record<string, unknown>,
    right: Record<string, unknown>
) => JSON.stringify(left) === JSON.stringify(right);

const createIndexIfMissing = async (
    db: Db,
    definition: IndexDefinition
) => {
    const indexes = await db.collection(definition.collection).indexes();
    const existing = indexes.find(
        (index) =>
            index.name === definition.name ||
            sameKeys(index.key, definition.keys)
    );

    if (existing) {
        return;
    }

    await db.collection(definition.collection).createIndex(definition.keys, {
        name: definition.name,
        ...(definition.options ?? {}),
    });
};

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

const assertNoDuplicateFieldValues = async (
    db: Db,
    collection: string,
    field: string
) => {
    const duplicates = await db
        .collection(collection)
        .aggregate([
            {
                $match: {
                    [field]: { $exists: true, $type: "string", $ne: "" },
                },
            },
            {
                $group: {
                    _id: `$${field}`,
                    count: { $sum: 1 },
                    ids: { $push: "$_id" },
                },
            },
            { $match: { count: { $gt: 1 } } },
            { $limit: 5 },
        ])
        .toArray();

    if (duplicates.length > 0) {
        const summary = duplicates
            .map((item) => `${String(item._id)} (${item.count})`)
            .join(", ");
        throw new Error(
            `Duplicate ${collection}.${field} values found before unique index creation: ${summary}`
        );
    }
};

const assertNoDuplicateHisNonces = async (db: Db) => {
    const duplicates = await db
        .collection("hisreplaynonces")
        .aggregate([
            {
                $group: {
                    _id: { client_id: "$client_id", nonce: "$nonce" },
                    count: { $sum: 1 },
                },
            },
            { $match: { count: { $gt: 1 } } },
            { $limit: 5 },
        ])
        .toArray();

    if (duplicates.length > 0) {
        throw new Error(
            "Duplicate HIS replay nonces found before unique index creation"
        );
    }
};

export class HardenTestRequestManagement1777600004000
    implements MigrationInterface
{
    public async up(db: Db, _client: MongoClient): Promise<void> {
        for (const preflight of UNIQUE_FIELD_PREFLIGHTS) {
            await assertNoDuplicateFieldValues(
                db,
                preflight.collection,
                preflight.field
            );
        }

        await assertNoDuplicateHisNonces(db);

        for (const definition of INDEXES) {
            await createIndexIfMissing(db, definition);
        }
    }

    public async down(db: Db, _client: MongoClient): Promise<void> {
        for (const definition of INDEXES) {
            await dropIndexIfExists(
                db,
                definition.collection,
                definition.name
            );
        }
    }
}
