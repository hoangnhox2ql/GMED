import { ClientSession, FilterQuery, Types, UpdateQuery } from "mongoose";
import { IKey } from "../interfaces/key.interface";
import { IWorkstation } from "../interfaces/workstation.interface";
import { KeyModel } from "../models/key.model";
import { BaseRepository } from "../../../repositories/base.repository";
import { hashKeyValue, normalizeKeyValue } from "../utils/key-secret.util";

export class KeyRepository extends BaseRepository<IKey> {
    constructor() {
        super(KeyModel);
    }

    findKeyByKeyValue(keyValue: string) {
        const normalizedKey = normalizeKeyValue(keyValue);
        const keyHash = hashKeyValue(normalizedKey);

        return KeyModel.findOne({
            $or: [{ key_hash: keyHash }, { key_value: normalizedKey }],
        }).populate<{
            assigned_workstation: IWorkstation;
        }>("assigned_workstation");
    }

    updateByKeyValue(
        keyValue: string,
        data: UpdateQuery<IKey>,
        session?: ClientSession
    ) {
        const normalizedKey = normalizeKeyValue(keyValue);
        const keyHash = hashKeyValue(normalizedKey);

        return KeyModel.findOneAndUpdate(
            { $or: [{ key_hash: keyHash }, { key_value: normalizedKey }] },
            data,
            {
                new: true,
                session,
                runValidators: true,
                context: "query",
            }
        );
    }

    updateWithFilter(
        filter: FilterQuery<IKey>,
        data: UpdateQuery<IKey>,
        session?: ClientSession
    ) {
        return KeyModel.findOneAndUpdate(filter, data, {
            new: true,
            session,
            runValidators: true,
            context: "query",
        });
    }

    /** Atomically add days to an unused key's expiry counter (no lost update). */
    incrementKeyExp(keyId: string, days: number, userId: string) {
        return KeyModel.findByIdAndUpdate(
            keyId,
            {
                $inc: { exp: days },
                $set: { updated_by: new Types.ObjectId(userId) },
            },
            { new: true }
        );
    }

    /**
     * Atomically extend a used key's end_at by `days`, anchored at the later of
     * the current end_at and now. MongoDB serializes writes to the document and
     * the pipeline reads the live value, so concurrent extensions accumulate.
     */
    extendKeyEndAt(keyId: string, days: number, userId: string) {
        return KeyModel.findByIdAndUpdate(
            keyId,
            [
                {
                    $set: {
                        end_at: {
                            $dateAdd: {
                                startDate: { $max: ["$end_at", "$$NOW"] },
                                unit: "day",
                                amount: days,
                            },
                        },
                        updated_by: new Types.ObjectId(userId),
                    },
                },
            ],
            { new: true }
        );
    }

    findAll(
        filter?: FilterQuery<IKey>,
        sort?: Record<string, 1 | -1>,
        page?: number,
        limit?: number
    ) {
        return super.findAll(filter, sort, page, limit).populate({
            path: "assigned_workstation",
            select: "name workstation_link status",
        });
    }
}
