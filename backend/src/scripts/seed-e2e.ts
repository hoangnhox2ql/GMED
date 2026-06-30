/**
 * Deterministic, idempotent seed for END-TO-END (Playwright) tests ONLY.
 *
 * Creates a single Admin role (grant_all) + an `admin/123456` user in whatever
 * database MONGO_DB_URI points at. Intended to run against a throwaway DB
 * (e.g. `lis_e2e`) — NEVER a real environment.
 *
 * Usage:
 *   MONGO_DB_URI="mongodb://localhost:27017/lis_e2e?replicaSet=rs0" \
 *     npx ts-node src/scripts/seed-e2e.ts
 */
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import { UserModel } from "../modules/system-management/models/user.model";
import { RoleModel } from "../modules/system-management/models/role.model";

const E2E_USERNAME = "admin";
const E2E_PASSWORD = "123456";

async function main() {
    const uri = process.env.MONGO_DB_URI;
    if (!uri) {
        console.error("❌ MONGO_DB_URI is required");
        process.exit(1);
    }
    if (!/lis_e2e|e2e|test/i.test(uri)) {
        console.error(
            "❌ Refusing to seed: MONGO_DB_URI must target a test database " +
                "(name must contain 'e2e' or 'test'). Got a non-test URI."
        );
        process.exit(1);
    }

    await mongoose.connect(uri);
    console.log("ℹ️  Connected to", uri.replace(/\/\/[^@]*@/, "//<redacted>@"));

    // 1) Admin role with grant_all so the seeded user can hit any authed route.
    const role = await RoleModel.findOneAndUpdate(
        { name: "Admin" },
        {
            $setOnInsert: {
                name: "Admin",
                description: "E2E admin role",
                permissions: [],
                grant_all: true,
                status: true,
            },
        },
        { upsert: true, new: true }
    );

    // 2) admin/123456 user (password is hashed manually — the model does not
    //    auto-hash, matching the project's existing setup.ts seed).
    const existing = await UserModel.findOne({ username: E2E_USERNAME });
    if (existing) {
        // Re-assert password + role + active status so reruns are deterministic.
        const salt = await bcrypt.genSalt(10);
        existing.set("password", await bcrypt.hash(E2E_PASSWORD, salt));
        existing.set("roles", [role!._id]);
        existing.set("status", true);
        await existing.save();
        console.log(`✅ Updated existing user '${E2E_USERNAME}'.`);
    } else {
        const salt = await bcrypt.genSalt(10);
        await UserModel.create({
            username: E2E_USERNAME,
            password: await bcrypt.hash(E2E_PASSWORD, salt),
            roles: [role!._id],
            status: true,
            detail_user: {
                user_code: "E2E_ADMIN",
                name: "E2E Admin",
                dob: new Date("1990-01-01"),
                address: "E2E",
                gender: 1,
            },
        });
        console.log(`✅ Created user '${E2E_USERNAME}'.`);
    }

    console.log(`✅ Seed complete: login with ${E2E_USERNAME} / ${E2E_PASSWORD}`);
    await mongoose.disconnect();
    process.exit(0);
}

main().catch(async (err) => {
    console.error("❌ Seed failed:", err?.message ?? err);
    try {
        await mongoose.disconnect();
    } catch {
        /* noop */
    }
    process.exit(1);
});
