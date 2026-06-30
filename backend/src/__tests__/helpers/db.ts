import mongoose from "mongoose";

import { validateEnv } from "../../config/env.config";

const env = validateEnv()!;

export const connectTestDb = async () => {
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(env.MONGO_DB_URI);
    }
};

export const disconnectTestDb = async () => {
    await mongoose.disconnect();
};
