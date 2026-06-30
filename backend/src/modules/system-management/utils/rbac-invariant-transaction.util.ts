import mongoose, { ClientSession } from "mongoose";

import {
    acquireRbacInvariantLock,
    ensureRbacInvariantLock,
} from "../models/rbac-invariant-lock.model";

/**
 * Runs `work` inside a transaction that first acquires the shared grant-all
 * coverage lock, serializing it against every other invariant-affecting
 * mutation (role/permission/status). The callback should perform its write and
 * then re-assert the invariant using the provided session, so it observes the
 * post-serialization state; throwing aborts the transaction.
 *
 * session.withTransaction retries the callback on transient errors (including
 * the write-conflict on the lock document), so the loser of a race re-runs
 * after the winner commits and its re-assert then correctly blocks.
 */
export const runWithGrantAllInvariantLock = async <T>(
    work: (session: ClientSession) => Promise<T>
): Promise<T> => {
    await ensureRbacInvariantLock();

    const session = await mongoose.startSession();
    try {
        let result: T;
        await session.withTransaction(async () => {
            await acquireRbacInvariantLock(session);
            result = await work(session);
        });
        return result!;
    } finally {
        await session.endSession();
    }
};
