import { Model } from "mongoose";

import { AccessHistoryModel } from "../models/access-history.model";
import { PermissionModel } from "../models/permission.model";
import { RoleModel } from "../models/role.model";
import { UserModel } from "../models/user.model";

type TextIndexDefinition = {
    model: Model<any>;
    name: string;
    keys: Record<string, "text">;
};

const TEXT_INDEXES: TextIndexDefinition[] = [
    {
        model: UserModel,
        name: "user_text_search_idx",
        keys: {
            username: "text",
            "detail_user.user_code": "text",
            "detail_user.name": "text",
        },
    },
    {
        model: RoleModel,
        name: "role_text_search_idx",
        keys: {
            name: "text",
            description: "text",
        },
    },
    {
        model: PermissionModel,
        name: "permission_text_search_idx",
        keys: {
            name: "text",
            description: "text",
        },
    },
    {
        model: AccessHistoryModel,
        name: "access_history_text_search_idx",
        keys: {
            username: "text",
            api: "text",
            function_name: "text",
        },
    },
];

const isTextIndex = (index: Record<string, any>) => {
    return Object.values(index.key ?? {}).includes("text");
};

const hasSameKeys = (
    actual: Record<string, any> | undefined,
    expected: Record<string, "text">
) => {
    return JSON.stringify(actual ?? {}) === JSON.stringify(expected);
};

export const ensureSystemManagementTextIndexes = async () => {
    const results: Array<{ collection: string; name: string; created: boolean }> = [];

    for (const definition of TEXT_INDEXES) {
        const indexes = await definition.model.collection.indexes();
        const namedIndex = indexes.find((index: any) => index.name === definition.name);

        if (namedIndex && !hasSameKeys(namedIndex.key, definition.keys)) {
            throw new Error(
                `Index ${definition.name} exists with unexpected keys on ${definition.model.collection.collectionName}`
            );
        }

        const conflictingTextIndex = indexes.find(
            (index: any) => isTextIndex(index) && index.name !== definition.name
        );
        if (conflictingTextIndex && !namedIndex) {
            throw new Error(
                `Collection ${definition.model.collection.collectionName} already has a different text index: ${conflictingTextIndex.name}`
            );
        }

        if (!namedIndex) {
            await definition.model.collection.createIndex(definition.keys, {
                name: definition.name,
            });
            results.push({
                collection: definition.model.collection.collectionName,
                name: definition.name,
                created: true,
            });
            continue;
        }

        results.push({
            collection: definition.model.collection.collectionName,
            name: definition.name,
            created: false,
        });
    }

    return results;
};
