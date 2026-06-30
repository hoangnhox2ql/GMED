import { randomUUID } from "crypto";
import { z } from "zod";

import { KeyRepository } from "../repositories/key.repository";
import { SystemConfigService } from "../../system-management/services/system-config.service";

import { buildSearchFilter, buildSortQuery } from "../../../utils/util";

import { FindKeyQuerySchema } from "../validations/key.validation";
import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";
import { KeyStatus } from "../enums/key.enum";
import { Types } from "mongoose";
import {
    buildKeyPersistenceFields,
    maskKeyParts,
} from "../utils/key-secret.util";

const KEY_SORT_FIELDS = [
    "status",
    "exp",
    "used_at",
    "end_at",
    "created_at",
    "updated_at",
] as const;

export class KeyService {
    private readonly keyRepository: KeyRepository;
    private readonly systemConfigService: SystemConfigService;

    constructor() {
        this.keyRepository = new KeyRepository();
        this.systemConfigService = new SystemConfigService();
    }

    async listAllKeys(query: z.infer<typeof FindKeyQuerySchema>) {
        const { search, sort, page, limit, status } = query;
        const filter = buildSearchFilter(
            search,
            ["key_value", "key_prefix", "key_suffix"],
            { status }
        );

        const sortOptions = buildSortQuery(sort, KEY_SORT_FIELDS);

        const total = await this.keyRepository.count(filter);
        const keys = await this.keyRepository.findAll(
            filter,
            sortOptions,
            page,
            limit
        );

        return {
            total,
            keys: keys.map((key: any) => ({
                ...key,
                key_value: maskKeyParts(
                    key.key_prefix,
                    key.key_suffix,
                    key.key_value
                ),
                key_hash: undefined,
                key_prefix: undefined,
                key_suffix: undefined,
            })),
        };
    }

    async createKey(userId: any, quantity: number) {
        // Get default key expiration from system config
        const systemConfig = await this.systemConfigService.getSystemConfigDTO();
        const defaultExpiration = systemConfig.keyExpiration || 60; // Default to 30 days if not configured

        const rawKeys: string[] = [];
        let keys = [];
        for (let i = 0; i < quantity; i++) {
            const rawKey = randomUUID();
            rawKeys.push(rawKey);
            keys.push({
                ...buildKeyPersistenceFields(rawKey),
                created_by: userId,
                exp: defaultExpiration, // Use the configured expiration value
            });
        }

        const createdKeys = await this.keyRepository.createMany(keys);
        return createdKeys.map((key: any, index) => ({
            ...(typeof key.toObject === "function" ? key.toObject() : key),
            key_value: rawKeys[index],
            key_hash: undefined,
            key_prefix: undefined,
            key_suffix: undefined,
        }));
    }

    async extendKey(userId: string, keyId: string, additionalDays?: number) {
        const key = await this.keyRepository.findById(keyId);
        if (!key) {
            throw new NotFoundError("Không tìm thấy key");
        }

        // If additionalDays is not provided, get the default value from system config
        if (additionalDays === undefined) {
            const systemConfig = await this.systemConfigService.getSystemConfigDTO();
            additionalDays = systemConfig.keyExpiration || 60; // Default to 30 days if not configured
        }

        if (key.status === KeyStatus.UNUSED) {
            // Atomic increment avoids the read-modify-write lost update.
            await this.keyRepository.incrementKeyExp(keyId, additionalDays, userId);
        } else {
            // Atomic: end_at = max(end_at, now) + days, computed server-side.
            await this.keyRepository.extendKeyEndAt(keyId, additionalDays, userId);
        }
    }

    async deleteKey(keyId: string) {
        const key = await this.keyRepository.findById(keyId);
        if (!key) {
            throw new NotFoundError("Không tìm thấy key");
        }

        if (key.status === KeyStatus.USED || key.assigned_workstation) {
            throw new ConflictError("Không thể xóa key đang được sử dụng");
        }

        const result = await this.keyRepository.deleteById(keyId);

        if (result.deletedCount === 0) {
            throw new NotFoundError("Không tìm thấy key");
        }
    }
}
