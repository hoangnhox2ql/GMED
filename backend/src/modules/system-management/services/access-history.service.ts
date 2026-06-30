import { z } from "zod";

import { IAccessHistory } from "../interfaces/access-history.interface";

import { AccessHistoryRepository } from "../repositories/access-history.repository";

import { FindQuerySchema } from "../../../validation/find-query.validation";
import {
    sanitizeAccessHistoryApi,
    sanitizeAccessHistoryForResponse,
    sanitizeStoredAccessHistoryRequestBody,
} from "../utils/access-history-redaction.util";
import {
    buildSystemManagementTextSearchFilter,
    buildSystemManagementTextSearchSort,
} from "../utils/text-search.util";
import {
    buildAllowedSortQuery,
    withSystemManagementPagination,
} from "../utils/query-options.util";

type RedactSensitiveRequestBodiesOptions = {
    dryRun?: boolean;
    batchSize?: number;
    apiPrefix?: string;
};

export class AccessHistoryService {
    private readonly accessHistoryRepository: AccessHistoryRepository;

    constructor() {
        this.accessHistoryRepository = new AccessHistoryRepository();
    }

    // Tạo mới một lịch sử truy cập
    async createAccessHistory(accessData: Partial<IAccessHistory>) {
        const createdHistory = await this.accessHistoryRepository.create(
            accessData
        );
        return {
            success: true,
            data: createdHistory,
        };
    }

    // Liệt kê tất cả lịch sử truy cập với phân trang và bộ lọc
    async listAllAccessHistory(query: z.infer<typeof FindQuerySchema>) {
        const { search, sort, page, limit } =
            withSystemManagementPagination(query);
        const filter = buildSystemManagementTextSearchFilter(search);

        const sortOptions = buildSystemManagementTextSearchSort(
            search,
            buildAllowedSortQuery(sort, [
                "created_at",
                "updated_at",
                "username",
                "actor_type",
                "actor_id",
                "actor_display",
                "api",
                "route_template",
                "http_method",
                "function_name",
                "miscellany.status",
            ])
        );

        const total = await this.accessHistoryRepository.count(filter);

        const history = await this.accessHistoryRepository.findAll(
            filter,
            sortOptions,
            page,
            limit
        );
        return {
            total,
            history: history.map((item: any) => sanitizeAccessHistoryForResponse(item)),
            page,
            limit,
        };
    }

    async redactSensitiveRequestBodies(options: RedactSensitiveRequestBodiesOptions = {}) {
        let scanned = 0;
        let updated = 0;
        let skipped = 0;
        const writeBatchSize = options.batchSize && options.batchSize > 0
            ? options.batchSize
            : 500;
        const pendingUpdates: Array<{ id: unknown; api?: string; requestBody?: unknown }> = [];

        const flushPendingUpdates = async () => {
            if (pendingUpdates.length === 0) {
                return;
            }

            if (!options.dryRun) {
                await this.accessHistoryRepository.bulkUpdateSanitizedAccessHistory(
                    pendingUpdates.splice(0, pendingUpdates.length)
                );
                return;
            }

            pendingUpdates.splice(0, pendingUpdates.length);
        };

        const cursor = this.accessHistoryRepository.findWithRequestBodyCursor({
            batchSize: options.batchSize,
            apiPrefix: options.apiPrefix,
        });
        for await (const history of cursor as any) {
            scanned++;
            const currentBody = history.miscellany?.request_body;
            const currentApi = history.api;
            const redactedApi = sanitizeAccessHistoryApi(currentApi);
            const redactedBody = sanitizeStoredAccessHistoryRequestBody(
                currentBody,
                redactedApi
            );
            const nextUpdate: { id: unknown; api?: string; requestBody?: unknown } = {
                id: history._id,
            };

            if (currentApi !== redactedApi) {
                nextUpdate.api = redactedApi;
            }

            if (JSON.stringify(currentBody) !== JSON.stringify(redactedBody)) {
                nextUpdate.requestBody = redactedBody;
            }

            if (nextUpdate.api === undefined && nextUpdate.requestBody === undefined) {
                skipped++;
                continue;
            }

            pendingUpdates.push(nextUpdate);
            updated++;

            if (pendingUpdates.length >= writeBatchSize) {
                await flushPendingUpdates();
            }
        }

        await flushPendingUpdates();

        return { scanned, updated, skipped };
    }
}
