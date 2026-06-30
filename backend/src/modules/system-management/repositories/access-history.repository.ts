import { BaseRepository } from "../../../repositories/base.repository";
import { escapeRegExp } from "../../../utils/util";
import { IAccessHistory } from "../interfaces/access-history.interface";
import { AccessHistoryModel } from "../models/access-history.model";

export class AccessHistoryRepository extends BaseRepository<IAccessHistory> {
    constructor() {
        super(AccessHistoryModel);
    }

    findWithRequestBodyCursor(options: { apiPrefix?: string; batchSize?: number } = {}) {
        const cleanupFilter = {
            $or: [
                { "miscellany.request_body": { $exists: true, $ne: null } },
                { api: { $regex: /\?/ } },
            ],
        };

        let filter: Record<string, any> = cleanupFilter;

        const apiPrefix = options.apiPrefix?.trim();
        if (apiPrefix) {
            filter = {
                $and: [
                    cleanupFilter,
                    { api: { $regex: new RegExp(`^${escapeRegExp(apiPrefix)}`) } },
                ],
            };
        }

        const query = AccessHistoryModel.find(filter);
        if (options.batchSize && options.batchSize > 0) {
            query.batchSize(options.batchSize);
        }

        return query.cursor();
    }

    bulkUpdateSanitizedAccessHistory(
        updates: Array<{ id: unknown; api?: string; requestBody?: unknown }>
    ) {
        const operations = updates.map((update) => {
            const set: Record<string, unknown> = {};
            if (update.api !== undefined) {
                set.api = update.api;
            }
            if (update.requestBody !== undefined) {
                set["miscellany.request_body"] = update.requestBody;
            }

            return {
                updateOne: {
                    filter: { _id: update.id },
                    update: { $set: set },
                },
            };
        });

        return AccessHistoryModel.bulkWrite(operations as any, {
            ordered: false,
            timestamps: false,
        } as any);
    }
}
