import mongoose from "mongoose";
import dotenv from "dotenv";
import { TestCatalogueModel } from "../../modules/category-management/models/test-catalogue.model";
import { SystemConfigModel } from "../../modules/system-management/models/system-config.model";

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

// Test the dynamic prefix functionality
const testDynamicPrefix = async () => {
    try {
        console.log("Testing dynamic prefix functionality...");

        // Get the current category prefix
        const configFromDB = await SystemConfigModel.findOne({ key: 'categoryPrefix' });
        const currentPrefix = configFromDB ? configFromDB.value : process.env.CATEGORY_PREFIX || 'CAT';
        console.log(`Current category prefix: ${currentPrefix}`);

        // Create a test catalogue
        const testCatalogue = new TestCatalogueModel({
            test_catalogue_name: "Test Dynamic Prefix",
            description: "Testing dynamic prefix functionality",
            status: true
        });

        // Save the test catalogue
        const savedCatalogue = await testCatalogue.save();
        console.log(`Created test catalogue with code: ${savedCatalogue.test_catalogue_code}`);

        // Check if the prefix is correct
        if (savedCatalogue.test_catalogue_code.startsWith(currentPrefix)) {
            console.log(`Success! The test catalogue code starts with the correct prefix: ${currentPrefix}`);
        } else {
            console.log(`Error: The test catalogue code does not start with the expected prefix.`);
            console.log(`Expected prefix: ${currentPrefix}`);
            console.log(`Actual code: ${savedCatalogue.test_catalogue_code}`);
        }

        // Clean up - delete the test catalogue
        await TestCatalogueModel.deleteOne({ _id: savedCatalogue._id });
        console.log("Test catalogue deleted.");

    } catch (error) {
        console.error("Error testing dynamic prefix:", error);
    }
};

// Main function
const main = async () => {
    try {
        // Connect to the database
        await connectDB();
        console.log("Connected to database");

        // Run the test
        await testDynamicPrefix();

        // Exit the process
        process.exit(0);
    } catch (error) {
        console.error("Error in main function:", error);
        process.exit(1);
    }
};

// Run the script
main();
