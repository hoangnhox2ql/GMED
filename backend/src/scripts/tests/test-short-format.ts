import mongoose from "mongoose";
import dotenv from "dotenv";
import { SystemConfigService } from "../../modules/system-management/services/system-config.service";
import { TestCatalogueModel } from "../../modules/category-management/models/test-catalogue.model";
import { SequenceModel } from "../../models/sequence.model";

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

// Reset the sequence for test_catalogue_code
const resetSequence = async () => {
    try {
        // Delete the sequence document
        await SequenceModel.deleteMany({});
        console.log("Sequence reset successfully");
    } catch (error) {
        console.error("Error resetting sequence:", error);
    }
};

// Test the short format functionality
const testShortFormat = async () => {
    try {
        console.log("Testing short format functionality...");
        
        // Reset the sequence
        await resetSequence();
        
        // Set the category prefix to "Q" in the database
        const systemConfigService = new SystemConfigService();
        await systemConfigService.setConfig('categoryPrefix', 'Q');
        console.log("Set category prefix to 'Q' in the database");
        
        // Create a test catalogue
        const testCatalogue = new TestCatalogueModel({
            test_catalogue_name: "Test Short Format",
            description: "Testing short format functionality",
            status: true
        });
        
        // Save the test catalogue
        const savedCatalogue = await testCatalogue.save();
        console.log(`Created test catalogue with code: ${savedCatalogue.test_catalogue_code}`);
        
        // Check if the format is correct
        if (savedCatalogue.test_catalogue_code === 'Q_00001') {
            console.log(`Success! The test catalogue code has the correct format: ${savedCatalogue.test_catalogue_code}`);
        } else {
            console.log(`Error: The test catalogue code does not have the expected format.`);
            console.log(`Expected format: Q_00001`);
            console.log(`Actual code: ${savedCatalogue.test_catalogue_code}`);
        }
        
        // Create another test catalogue to check incrementation
        const testCatalogue2 = new TestCatalogueModel({
            test_catalogue_name: "Test Short Format 2",
            description: "Testing short format functionality - second test",
            status: true
        });
        
        // Save the second test catalogue
        const savedCatalogue2 = await testCatalogue2.save();
        console.log(`Created second test catalogue with code: ${savedCatalogue2.test_catalogue_code}`);
        
        // Check if the format is correct and incremented
        if (savedCatalogue2.test_catalogue_code === 'Q_00002') {
            console.log(`Success! The second test catalogue code has the correct format and incremented: ${savedCatalogue2.test_catalogue_code}`);
        } else {
            console.log(`Error: The second test catalogue code does not have the expected format or did not increment correctly.`);
            console.log(`Expected format: Q_00002`);
            console.log(`Actual code: ${savedCatalogue2.test_catalogue_code}`);
        }
        
        // Clean up - delete the test catalogues
        await TestCatalogueModel.deleteOne({ _id: savedCatalogue._id });
        await TestCatalogueModel.deleteOne({ _id: savedCatalogue2._id });
        console.log("Test catalogues deleted.");
        
        // Reset the category prefix to the original value
        await systemConfigService.setConfig('categoryPrefix', 'CAT');
        console.log("Reset category prefix to 'CAT' in the database");
        
    } catch (error) {
        console.error("Error testing short format:", error);
    }
};

// Main function
const main = async () => {
    try {
        // Connect to the database
        await connectDB();
        console.log("Connected to database");
        
        // Run the test
        await testShortFormat();
        
        // Exit the process
        process.exit(0);
    } catch (error) {
        console.error("Error in main function:", error);
        process.exit(1);
    }
};

// Run the script
main();
