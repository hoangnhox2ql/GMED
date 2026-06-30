import { Types } from "mongoose";

import {
    CreateTestCatalogueSchema,
    FindTestCatalogueQuerySchema,
} from "../../../modules/category-management/validations/test-catalogue.validation";
import {
    CreateTestListSchema,
    FindTestListQuerySchema,
    UpdateTestListSchema,
} from "../../../modules/category-management/validations/test-list.validation";
import {
    CreateSampleTypeSchema,
    FindSampleTypeQuerySchema,
} from "../../../modules/sample-management/validations/sample-type.validation";
import {
    CreateTestIndexSchema,
    UpdateTestIndexSchema,
} from "../../../modules/test-index/validations/test-index.validation";

describe("master-data validation schemas", () => {
    const objectId = new Types.ObjectId().toString();

    it("requires sample type and test index names", () => {
        expect(
            CreateSampleTypeSchema.safeParse({
                sample_type_code: "SERUM",
                type_name: "Serum",
            }).success
        ).toBe(false);
        expect(
            CreateTestIndexSchema.safeParse({
                test_index_code: "GLU",
            }).success
        ).toBe(false);
    });

    it("normalizes and bounds test index fields", () => {
        const parsed = CreateTestIndexSchema.parse({
            test_index_code: " GLU ",
            index_name: " Glucose ",
            alias: " ",
        });

        expect(parsed).toEqual({
            test_index_code: "GLU",
            index_name: "Glucose",
            alias: undefined,
        });
        expect(
            CreateTestIndexSchema.safeParse({
                test_index_code: "   ",
                index_name: "Glucose",
            }).success
        ).toBe(false);
        expect(
            CreateTestIndexSchema.safeParse({
                test_index_code: "G".repeat(101),
                index_name: "Glucose",
            }).success
        ).toBe(false);
        expect(UpdateTestIndexSchema.parse({ alias: " " })).toEqual({
            alias: undefined,
        });
    });

    it("validates catalogue required fields and status query transform", () => {
        expect(CreateTestCatalogueSchema.safeParse({}).success).toBe(false);
        expect(
            CreateTestCatalogueSchema.safeParse({
                test_catalogue_name: "   ",
            }).success
        ).toBe(false);
        expect(
            (FindSampleTypeQuerySchema.parse({ status: "true" }) as any).status
        ).toBeUndefined();
        expect(FindTestCatalogueQuerySchema.parse({ status: "false" }).status).toBe(
            false
        );
        expect(
            FindTestCatalogueQuerySchema.safeParse({ status: "inactive" }).success
        ).toBe(false);
    });

    it("requires sample type when a test list has indices", () => {
        expect(
            CreateTestListSchema.safeParse({
                test_list_name: "Glucose",
                test_catalogue: [objectId],
                test_indices: [
                    {
                        test_index_id: objectId,
                        order: 1,
                    },
                ],
                near_appointment_hours: 1,
            }).success
        ).toBe(false);
    });

    it("requires exactly one appointment window on test list create/update", () => {
        expect(
            CreateTestListSchema.safeParse({
                test_list_name: "Glucose",
                sample_type: objectId,
                test_catalogue: [objectId],
                test_indices: [],
            }).success
        ).toBe(false);
        expect(
            CreateTestListSchema.safeParse({
                test_list_name: "Glucose",
                sample_type: objectId,
                test_catalogue: [objectId],
                test_indices: [],
                near_appointment_hours: 1,
                far_appointment_days: 1,
            }).success
        ).toBe(false);
        expect(
            UpdateTestListSchema.safeParse({
                near_appointment_hours: 1,
                far_appointment_days: 1,
            }).success
        ).toBe(false);
    });

    it("rejects duplicate catalogue ids and blank strings on test list create", () => {
        expect(
            CreateTestListSchema.safeParse({
                test_list_name: "   ",
                test_catalogue: [objectId],
                test_indices: [],
                near_appointment_hours: 1,
            }).success
        ).toBe(false);

        expect(
            CreateTestListSchema.safeParse({
                test_list_name: "Glucose",
                test_catalogue: [objectId, objectId],
                test_indices: [],
                near_appointment_hours: 1,
            }).success
        ).toBe(false);
    });

    it("allows updating test indices without resending sample type", () => {
        expect(
            UpdateTestListSchema.safeParse({
                test_indices: [
                    {
                        test_index_id: objectId,
                        order: 1,
                    },
                ],
            }).success
        ).toBe(true);
    });

    it("rejects invalid test list status query values", () => {
        expect(FindTestListQuerySchema.parse({ status: "true" }).status).toBe(
            true
        );
        expect(
            FindTestListQuerySchema.safeParse({ status: "anything" }).success
        ).toBe(false);
    });

    it("validates nested ObjectIds and positive index order", () => {
        expect(
            CreateTestListSchema.safeParse({
                test_list_name: "Glucose",
                sample_type: objectId,
                test_catalogue: ["not-objectid"],
                test_indices: [
                    {
                        test_index_id: objectId,
                        order: 1,
                    },
                ],
                near_appointment_hours: 1,
            }).success
        ).toBe(false);
        expect(
            CreateTestListSchema.safeParse({
                test_list_name: "Glucose",
                sample_type: objectId,
                test_catalogue: [objectId],
                test_indices: [
                    {
                        test_index_id: objectId,
                        order: 0,
                    },
                ],
                near_appointment_hours: 1,
            }).success
        ).toBe(false);
    });
});
