import { createHash } from "crypto";
import { Db, MongoClient } from "mongodb";
import { MigrationInterface } from "mongo-migrate-ts";

const KEY_INDEXES = [
    {
        name: "keys_hash_unique_idx",
        keys: { key_hash: 1 },
        options: { unique: true, sparse: true },
    },
    {
        name: "keys_status_end_at_idx",
        keys: { status: 1, end_at: 1 },
        options: {},
    },
    {
        name: "keys_assigned_workstation_idx",
        keys: { assigned_workstation: 1 },
        options: {},
    },
] as const;

const DEVICE_INDEXES = [
    {
        name: "devices_status_created_at_idx",
        keys: { status: 1, created_at: -1 },
    },
    {
        name: "devices_workstation_status_idx",
        keys: { workstation: 1, status: 1 },
    },
    {
        name: "devices_sample_type_status_idx",
        keys: { sample_type: 1, status: 1 },
    },
    {
        name: "devices_supplier_status_idx",
        keys: { supplier: 1, status: 1 },
    },
    {
        name: "devices_test_index_idx",
        keys: { "device_test_indexes.test_index": 1 },
    },
    {
        name: "devices_device_test_index_idx",
        keys: { "device_test_indexes.device_test_index": 1 },
    },
    {
        name: "devices_tcp_client_idx",
        keys: {
            "technical_link.tcp_client.ip_address": 1,
            "technical_link.tcp_client.port": 1,
        },
        options: { sparse: true },
    },
    {
        name: "devices_tcp_server_idx",
        keys: {
            "technical_link.tcp_server.ip_address": 1,
            "technical_link.tcp_server.port": 1,
        },
        options: { sparse: true },
    },
] as const;

const WORKSTATION_INDEXES = [
    {
        name: "workstations_status_created_at_idx",
        keys: { status: 1, created_at: -1 },
    },
    {
        name: "workstations_key_idx",
        keys: { key: 1 },
    },
] as const;

const normalizeKeyValue = (value: string) => value.trim().toLowerCase();

const hashKeyValue = (value: string) =>
    createHash("sha256").update(normalizeKeyValue(value)).digest("hex");

const maskKeyParts = (prefix: string, suffix: string) =>
    `${prefix}...${suffix}`;

const persistedMaskedKeyValue = (
    prefix: string,
    suffix: string,
    keyHash: string
) => `${maskKeyParts(prefix, suffix)}#${keyHash.slice(0, 8)}`;

const getKeyParts = (keyValue: string) => {
    const normalized = normalizeKeyValue(keyValue);
    return {
        prefix: normalized.slice(0, 8),
        suffix: normalized.slice(-4),
    };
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

export class HardenDeviceManagement1777600003000
    implements MigrationInterface
{
    public async up(db: Db, _client: MongoClient): Promise<void> {
        const keys = await db
            .collection("keys")
            .find(
                {},
                {
                    projection: {
                        _id: 1,
                        key_value: 1,
                        key_hash: 1,
                        key_prefix: 1,
                        key_suffix: 1,
                    },
                }
            )
            .toArray();

        const seenHashes = new Map<string, unknown>();

        for (const key of keys) {
            let keyHash = key.key_hash as string | undefined;
            let keyPrefix = key.key_prefix as string | undefined;
            let keySuffix = key.key_suffix as string | undefined;
            let maskedKeyValue = key.key_value as string | undefined;

            if (!keyHash) {
                if (
                    typeof key.key_value !== "string" ||
                    key.key_value.includes("...")
                ) {
                    throw new Error(
                        `Cannot backfill hash for key ${key._id}: plaintext key_value is missing`
                    );
                }

                keyHash = hashKeyValue(key.key_value);
                const parts = getKeyParts(key.key_value);
                keyPrefix = parts.prefix;
                keySuffix = parts.suffix;
                maskedKeyValue = persistedMaskedKeyValue(
                    keyPrefix,
                    keySuffix,
                    keyHash
                );
            } else if (!keyPrefix || !keySuffix) {
                if (
                    typeof key.key_value === "string" &&
                    key.key_value.includes("...")
                ) {
                    const [prefix, suffixWithTag] = key.key_value.split("...");
                    keyPrefix = keyPrefix ?? prefix;
                    keySuffix =
                        keySuffix ?? suffixWithTag.split("#")[0];
                    maskedKeyValue = persistedMaskedKeyValue(
                        keyPrefix,
                        keySuffix,
                        keyHash
                    );
                } else if (typeof key.key_value === "string") {
                    const parts = getKeyParts(key.key_value);
                    keyPrefix = keyPrefix ?? parts.prefix;
                    keySuffix = keySuffix ?? parts.suffix;
                    maskedKeyValue = persistedMaskedKeyValue(
                        keyPrefix,
                        keySuffix,
                        keyHash
                    );
                }
            } else {
                maskedKeyValue = persistedMaskedKeyValue(
                    keyPrefix,
                    keySuffix,
                    keyHash
                );
            }

            if (!keyHash || !keyPrefix || !keySuffix || !maskedKeyValue) {
                throw new Error(
                    `Cannot backfill key secret metadata for key ${key._id}`
                );
            }

            if (seenHashes.has(keyHash)) {
                throw new Error(
                    `Duplicate key hash detected while hardening keys: ${keyHash}`
                );
            }
            seenHashes.set(keyHash, key._id);

            await db.collection("keys").updateOne(
                { _id: key._id },
                {
                    $set: {
                        key_hash: keyHash,
                        key_prefix: keyPrefix,
                        key_suffix: keySuffix,
                        key_value: maskedKeyValue,
                    },
                }
            );
        }

        for (const definition of KEY_INDEXES) {
            await db
                .collection("keys")
                .createIndex(definition.keys, {
                    name: definition.name,
                    ...definition.options,
                });
        }

        for (const definition of DEVICE_INDEXES) {
            await db
                .collection("devices")
                .createIndex(definition.keys, {
                    name: definition.name,
                    ...(definition as any).options,
                });
        }

        for (const definition of WORKSTATION_INDEXES) {
            await db
                .collection("workstations")
                .createIndex(definition.keys, { name: definition.name });
        }
    }

    public async down(db: Db, _client: MongoClient): Promise<void> {
        for (const definition of KEY_INDEXES) {
            await dropIndexIfExists(db, "keys", definition.name);
        }

        for (const definition of DEVICE_INDEXES) {
            await dropIndexIfExists(db, "devices", definition.name);
        }

        for (const definition of WORKSTATION_INDEXES) {
            await dropIndexIfExists(db, "workstations", definition.name);
        }
    }
}
