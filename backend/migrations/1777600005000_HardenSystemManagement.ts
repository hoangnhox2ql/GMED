import { Db, MongoClient } from "mongodb";
import { MigrationInterface } from "mongo-migrate-ts";

type IndexKeyValue = 1 | -1 | "text";

type IndexDefinition = {
    collection: string;
    name: string;
    keys: Record<string, IndexKeyValue>;
    options?: Record<string, unknown>;
};

const INDEXES: IndexDefinition[] = [
    {
        collection: "users",
        name: "users_status_created_at_idx",
        keys: { status: 1, created_at: -1, _id: 1 },
    },
    {
        collection: "users",
        name: "users_roles_status_created_at_idx",
        keys: { roles: 1, status: 1, created_at: -1 },
    },
    {
        collection: "users",
        name: "users_refresh_token_status_idx",
        keys: { refresh_token: 1, status: 1 },
        options: { partialFilterExpression: { refresh_token: { $type: "string" } } },
    },
    {
        collection: "users",
        name: "users_updated_at_idx",
        keys: { updated_at: -1 },
    },
    {
        collection: "roles",
        name: "roles_status_created_at_idx",
        keys: { status: 1, created_at: -1 },
    },
    {
        collection: "roles",
        name: "roles_grant_all_status_idx",
        keys: { grant_all: 1, status: 1 },
    },
    {
        collection: "roles",
        name: "roles_updated_at_idx",
        keys: { updated_at: -1 },
    },
    {
        collection: "permissions",
        name: "permissions_status_created_at_idx",
        keys: { status: 1, created_at: -1 },
    },
    {
        collection: "permissions",
        name: "permissions_updated_at_idx",
        keys: { updated_at: -1 },
    },
    {
        collection: "accesshistories",
        name: "accesshistories_username_created_at_idx",
        keys: { username: 1, created_at: -1 },
    },
    {
        collection: "accesshistories",
        name: "accesshistories_actor_created_at_idx",
        keys: { actor_type: 1, actor_id: 1, created_at: -1 },
    },
    {
        collection: "accesshistories",
        name: "accesshistories_api_created_at_idx",
        keys: { api: 1, created_at: -1 },
    },
    {
        collection: "accesshistories",
        name: "accesshistories_route_template_created_at_idx",
        keys: { route_template: 1, created_at: -1 },
    },
    {
        collection: "accesshistories",
        name: "accesshistories_function_name_created_at_idx",
        keys: { function_name: 1, created_at: -1 },
    },
    {
        collection: "accesshistories",
        name: "accesshistories_http_method_created_at_idx",
        keys: { http_method: 1, created_at: -1 },
    },
    {
        collection: "accesshistories",
        name: "accesshistories_status_created_at_idx",
        keys: { "miscellany.status": 1, created_at: -1 },
    },
    {
        collection: "systemconfigs",
        name: "systemconfigs_key_unique_idx",
        keys: { key: 1 },
        options: { unique: true },
    },
    {
        collection: "systemconfigs",
        name: "systemconfigs_updated_at_idx",
        keys: { updated_at: -1 },
    },
];

const UNIQUE_FIELD_PREFLIGHTS = [
    { collection: "users", field: "username" },
    { collection: "users", field: "detail_user.user_code" },
    { collection: "roles", field: "name" },
    { collection: "permissions", field: "name" },
    { collection: "systemconfigs", field: "key" },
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
            `Duplicate ${collection}.${field} values found before system-management index creation: ${summary}`
        );
    }
};

export class HardenSystemManagement1777600005000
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
