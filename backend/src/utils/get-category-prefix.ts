import dotenv from "dotenv";
import { SystemConfigService } from "../modules/system-management/services/system-config.service";

// Load environment variables
dotenv.config();

/**
 * Get the category prefix for test catalogue codes
 * Priority:
 * 1. Database
 * 2. Environment variable
 * 3. Default value
 *
 * @param categoryType The type of category (e.g., 'TC' for test catalogue)
 * @returns The category prefix to use
 */
export const getCategoryPrefix = async (categoryType: string): Promise<string> => {
    try {
        const systemConfigService = new SystemConfigService();
        const categoryPrefix = await systemConfigService.getCategoryPrefix(categoryType);

        if (categoryPrefix) {
            // Return the clean prefix from database
            return categoryPrefix;
        }

        // If not in database, try environment variable
        if (process.env.CATEGORY_PREFIX) {
            // Return the clean prefix from environment variable
            return process.env.CATEGORY_PREFIX;
        }

        // Default fallback
        return categoryType;
    } catch (error) {
        console.error('Error getting category prefix:', error);
        // In case of error, return the original category type as fallback
        return categoryType;
    }
};
