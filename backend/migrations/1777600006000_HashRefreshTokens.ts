import { Db, MongoClient } from "mongodb";
import { MigrationInterface } from "mongo-migrate-ts";

const OBSOLETE_INDEX = {
    collection: "users",
    name: "users_refresh_token_status_idx",
};

export class HashRefreshTokens1777600006000 implements MigrationInterface {
    public async up(db: Db, _client: MongoClient): Promise<void> {
        // Hard invalidation: pre-migration refresh tokens were stored in
        // plaintext and are no longer comparable to the new SHA-256 hash format.
        // Clearing them removes plaintext at rest and forces every user to log
        // in again once.
        await db
            .collection("users")
            .updateMany(
                { refresh_token: { $ne: null } },
                { $set: { refresh_token: null } }
            );

        // The refresh flow now looks users up by _id, so the index that
        // supported the old scan-by-token lookup is obsolete.
        await this.dropIndexIfExists(db);
    }

    public async down(_db: Db, _client: MongoClient): Promise<void> {
        // Plaintext refresh tokens cannot be restored; nothing to roll back.
    }

    private async dropIndexIfExists(db: Db): Promise<void> {
        try {
            await db
                .collection(OBSOLETE_INDEX.collection)
                .dropIndex(OBSOLETE_INDEX.name);
        } catch (error: any) {
            if (error?.codeName !== "IndexNotFound" && error?.code !== 27) {
                throw error;
            }
        }
    }
}
