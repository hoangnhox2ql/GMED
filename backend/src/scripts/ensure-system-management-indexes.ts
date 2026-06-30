import mongoose from "mongoose";

import { logger } from "../config/logger";
import { connectToDB } from "../config/mongoose";
import { ensureSystemManagementTextIndexes } from "../modules/system-management/utils/system-management-indexes.util";

const main = async () => {
    await connectToDB();
    const result = await ensureSystemManagementTextIndexes();

    logger.info("System management text index verification completed", {
        indexes: result,
    });
    await mongoose.disconnect();
};

main().catch(async (error) => {
    logger.error("System management text index verification failed", error);
    await mongoose.disconnect();
    process.exit(1);
});
