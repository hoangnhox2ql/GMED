import { connect, set, connection } from "mongoose";
import { getEnvConfig, isProductionEnv } from "./env.config";
import { logger } from "./logger";

let handlersRegistered = false;

// Connect to MongoDB
export const connectToDB = async () => {
    try {
        set("strictQuery", false);

        const envConfig = getEnvConfig();
        const db = await connect(envConfig.MONGO_DB_URI, {
            serverSelectionTimeoutMS: envConfig.mongo.serverSelectionTimeoutMS,
            maxPoolSize: envConfig.mongo.maxPoolSize,
            minPoolSize: envConfig.mongo.minPoolSize,
            autoIndex: envConfig.mongo.autoIndex,
        });
        logger.info(`MongoDB connected to ${db.connection.name}`);

        if (isProductionEnv() && !envConfig.mongo.autoIndex) {
            logger.warn(
                "Mongoose autoIndex is disabled in production. Ensure schema indexes are built via migrations/ensure-index scripts (set MONGO_AUTO_INDEX=true to re-enable)."
            );
        }

        if (!handlersRegistered) {
            handlersRegistered = true;

            connection.on("connected", () => {
                logger.info("Mongoose connection is established.");
            });

            connection.on("error", (err) => {
                logger.error("Mongoose connection error:", err);
            });

            connection.on("disconnected", () => {
                logger.warn("Mongoose connection is disconnected.");
            });

        }
    } catch (error) {
        logger.error("Failed to connect to MongoDB:", error);
        process.exit(1); // Exit the application on critical failure
    }
};
