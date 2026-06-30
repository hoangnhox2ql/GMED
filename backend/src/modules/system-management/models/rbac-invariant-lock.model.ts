import { ClientSession, Schema, model } from "mongoose";

export const GRANT_ALL_COVERAGE_LOCK = "grant-all-coverage";

/**
 * A singleton document used purely as a serialization point. Every mutation that
 * could break the "at least one active super-admin" invariant writes this
 * document inside its transaction, so concurrent mutations write-conflict and
 * are serialized (the loser is retried by session.withTransaction). Without a
 * shared write the two mutations touch disjoint documents and snapshot isolation
 * would let both commit, breaking the multi-document invariant.
 */
const rbacInvariantLockSchema = new Schema(
    {
        _id: { type: String },
        rev: { type: Number, default: 0 },
    },
    { versionKey: false, timestamps: false }
);

export const RbacInvariantLockModel = model(
    "RbacInvariantLock",
    rbacInvariantLockSchema
);

/** Idempotently ensure the singleton lock document exists (runs outside the txn). */
export const ensureRbacInvariantLock = () =>
    RbacInvariantLockModel.updateOne(
        { _id: GRANT_ALL_COVERAGE_LOCK },
        { $setOnInsert: { rev: 0 } },
        { upsert: true }
    );

/** Take the serialization point inside a transaction. */
export const acquireRbacInvariantLock = (session: ClientSession) =>
    RbacInvariantLockModel.updateOne(
        { _id: GRANT_ALL_COVERAGE_LOCK },
        { $inc: { rev: 1 } },
        { session }
    );
