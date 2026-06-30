import mongoose from "mongoose";

import { connectToDB } from "../config/mongoose";
import { logger } from "../config/logger";
import { AccessHistoryService } from "../modules/system-management/services/access-history.service";

const parseArgs = () => {
    const args = process.argv.slice(2);
    const options: { dryRun?: boolean; batchSize?: number; apiPrefix?: string } = {};

    for (let index = 0; index < args.length; index++) {
        const arg = args[index];
        if (arg === "--dry-run") {
            options.dryRun = true;
            continue;
        }

        if (arg === "--batch-size") {
            const value = Number(args[index + 1]);
            if (Number.isSafeInteger(value) && value > 0) {
                options.batchSize = value;
                index++;
            }
            continue;
        }

        if (arg.startsWith("--batch-size=")) {
            const value = Number(arg.slice("--batch-size=".length));
            if (Number.isSafeInteger(value) && value > 0) {
                options.batchSize = value;
            }
            continue;
        }

        if (arg === "--api-prefix") {
            const value = args[index + 1]?.trim();
            if (value) {
                options.apiPrefix = value;
                index++;
            }
            continue;
        }

        if (arg.startsWith("--api-prefix=")) {
            const value = arg.slice("--api-prefix=".length).trim();
            if (value) {
                options.apiPrefix = value;
            }
        }
    }

    return options;
};

const main = async () => {
    await connectToDB();

    const accessHistoryService = new AccessHistoryService();
    const result = await accessHistoryService.redactSensitiveRequestBodies(parseArgs());

    logger.info("Access history sensitive request body cleanup completed", result);
    await mongoose.disconnect();
};

main().catch(async (error) => {
    logger.error("Access history sensitive request body cleanup failed", error);
    await mongoose.disconnect();
    process.exit(1);
});
