import mongoose from "mongoose";
import dotenv from "dotenv";
import { SystemConfigService } from "../../modules/system-management/services/system-config.service";
import { TestCatalogueModel } from "../../modules/category-management/models/test-catalogue.model";

// Load environment variables
dotenv.config();

// Connect to MongoDB
const connectDB = async () => {
    try {
        const mongoURI = process.env.MONGO_DB_URI || "mongodb://localhost:27017/lis";
        await mongoose.connect(mongoURI);
        console.log("MongoDB connected");
    } catch (error) {
        console.error("MongoDB connection error:", error);
        process.exit(1);
    }
};

// Test the fixed format functionality
const testFixedFormat = async () => {
    try {
        console.log("Testing fixed format functionality...");

        // Set the category prefix to "CAT" in the database
        const systemConfigService = new SystemConfigService();
        await systemConfigService.setConfig('categoryPrefix', 'CAT');
        console.log("Set category prefix to 'CAT' in the database");

        // Create a test catalogue
        const testCatalogue = new TestCatalogueModel({
            test_catalogue_name: "Test Fixed Format",
            description: "Testing fixed format functionality",
            status: true
        });

        // Save the test catalogue
        const savedCatalogue = await testCatalogue.save();
        console.log(`Created test catalogue with code: ${savedCatalogue.test_catalogue_code}`);

        // Check if the format is correct
        if (savedCatalogue.test_catalogue_code.match(/^CAT_\d+$/)) {
            console.log(`Success! The test catalogue code has the correct format: ${savedCatalogue.test_catalogue_code}`);
        } else {
            console.log(`Error: The test catalogue code does not have the expected format.`);
            console.log(`Expected format: CAT_XXXXX where X is a digit`);
            console.log(`Actual code: ${savedCatalogue.test_catalogue_code}`);
        }

        // Clean up - delete the test catalogue
        await TestCatalogueModel.deleteOne({ _id: savedCatalogue._id });
        console.log("Test catalogue deleted.");

    } catch (error) {
        console.error("Error testing fixed format:", error);
    }
};

// Main function
const main = async () => {
    try {
        // Connect to the database
        await connectDB();
        console.log("Connected to database");

        // Run the test
        await testFixedFormat();

        // Exit the process
        process.exit(0);
    } catch (error) {
        console.error("Error in main function:", error);
        process.exit(1);
    }
};

// Run the script
main();
