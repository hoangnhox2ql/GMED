import { SystemConfigService } from "../modules/system-management/services/system-config.service";
import mongoose from "mongoose";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Connect to MongoDB
const connectDB = async () => {
    try {
        const mongoURI = process.env.MONGO_URI || "mongodb://localhost:27017/lis";
        await mongoose.connect(mongoURI);
        console.log("MongoDB connected");
    } catch (error) {
        console.error("MongoDB connection error:", error);
        process.exit(1);
    }
};

// Create default system configuration
const createDefaultSystemConfig = async () => {
    try {
        const systemConfigService = new SystemConfigService();

        // Default configuration values
        const defaultConfig = {
            fontSize: 14,
            categoryPrefix: 'CAT',
            keyExpiration: 30,
            hisEndpoint: '',
            reportTemplate: null
        };

        // Update or create each config entry
        await systemConfigService.updateSystemConfigDTO(defaultConfig);

        console.log("Default system configuration created successfully");
    } catch (error) {
        console.error("Error creating default system configuration:", error);
    }
};

// Main function
const main = async () => {
    await connectDB();
    await createDefaultSystemConfig();
    process.exit(0);
};

// Run the script
main();
