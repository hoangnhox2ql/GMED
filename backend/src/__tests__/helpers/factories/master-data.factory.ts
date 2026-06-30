import { Types } from "mongoose";

import { TestCatalogueModel } from "../../../modules/category-management/models/test-catalogue.model";
import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { SampleTypeModel } from "../../../modules/sample-management/models/sample-type.model";
import { TestIndexModel } from "../../../modules/test-index/models/test-index.model";

export const createTestListFixture = async (
    runId: string,
    createdBy: Types.ObjectId,
    suffix: string
) => {
    const sampleType = await SampleTypeModel.create({
        sample_type_code: `${runId}_${suffix}_SERUM`,
        type_name: `${runId} ${suffix} serum`,
        storage_conditions: "2-8C",
        created_by: createdBy,
    });

    const testIndex = await TestIndexModel.create({
        test_index_code: `${runId}_${suffix}_ALT`,
        index_name: `${runId} ${suffix} ALT`,
        created_by: createdBy,
    });

    const testCatalogue = await TestCatalogueModel.create({
        test_catalogue_name: `${runId} ${suffix} catalogue`,
        created_by: createdBy,
    });

    const testList = await TestListModel.create({
        test_list_name: `${runId} ${suffix} test list`,
        sample_type: sampleType._id,
        test_catalogue: [testCatalogue._id],
        test_indices: [
            {
                test_index_id: testIndex._id,
                test_index_code: testIndex.test_index_code,
                index_name: testIndex.index_name,
                unit: "U/L",
                order: 1,
                ranges: { normal_values: "7-56" },
            },
        ],
        near_appointment_hours: 1,
        created_by: createdBy,
    });

    await TestCatalogueModel.updateOne(
        { _id: testCatalogue._id },
        { $push: { test_lists: testList._id } }
    );

    return { sampleType, testIndex, testCatalogue, testList };
};
