import { Types } from "mongoose";

import { Gender } from "../../../enums/gender.enum";
import {
    CreateTestRequestSchema,
    FindSamplesByStatusQuerySchema,
    TestRequestStatsQuerySchema,
} from "../../../modules/test-request-management/validations/test-request.validation";
import {
    CreateTestResult,
    UpdateResultValueSchema,
} from "../../../modules/test-request-management/validations/test-result.validation";
import { UpdateTestRequestSchema } from "../../../modules/test-request-management/validations/update-test-request.validation";
import {
    AnalyzeSampleSchema,
    UpdateAppointmentSchema,
} from "../../../modules/sample-management/validations/sample.validation";

describe("LIS validation schemas", () => {
    const objectId = new Types.ObjectId().toString();

    it("requires patient demographics when no patient code is supplied", () => {
        const result = CreateTestRequestSchema.safeParse({
            test_request: {
                doctor_infor: {
                    doctor_name: "Dr Test",
                    department: "Lab",
                    diagnostic: "Checkup",
                },
                patient_infor: {
                    patient_name: "Missing DOB",
                    gender: Gender.OTHER,
                },
            },
            test_lists: [objectId],
        });

        expect(result.success).toBe(false);
    });

    it("validates test list ids and preserves HIS insurance transform shape", () => {
        expect(
            CreateTestRequestSchema.safeParse({
                test_request: {
                    doctor_infor: {
                        doctor_name: "Dr Test",
                        department: "Lab",
                        diagnostic: "Checkup",
                    },
                    patient_infor: {
                        patient_name: "Patient",
                        dob: "1990-01-01",
                        gender: Gender.OTHER,
                    },
                },
                test_lists: ["not-objectid"],
            }).success
        ).toBe(false);

        const updateResult = UpdateTestRequestSchema.parse({
            test_request: {
                patient_infor: {
                    insurance_info: {
                        number_insurance: "INS-001",
                        start_date: "2026-01-01",
                        end_date: "2026-12-31",
                    },
                },
            },
            test_lists: [objectId],
        });

        expect(updateResult.test_request?.patient_infor?.insurance_info).toContain(
            "INS-001"
        );
    });

    it("rejects duplicate manual result values and empty result updates", () => {
        const duplicateResult = CreateTestResult.safeParse({
            sample_code: "SMP001",
            result_value: [
                {
                    lis_lab_indicator_id: "GLU",
                    lab_indicator_value: "90",
                },
                {
                    lis_lab_indicator_id: "GLU",
                    lab_indicator_value: "91",
                },
            ],
        });

        expect(duplicateResult.success).toBe(false);
        if (!duplicateResult.success) {
            expect(JSON.stringify(duplicateResult.error.issues)).toContain(
                "Danh sách chỉ số xét nghiệm không được trùng lặp"
            );
        }
        expect(UpdateResultValueSchema.safeParse([]).success).toBe(false);
    });

    it("validates sample device and appointment inputs", () => {
        expect(AnalyzeSampleSchema.safeParse({ devices: [] }).success).toBe(false);
        expect(
            AnalyzeSampleSchema.safeParse({ devices: ["not-objectid"] }).success
        ).toBe(false);
        expect(
            AnalyzeSampleSchema.safeParse({
                devices: [objectId, objectId],
            }).success
        ).toBe(false);
        expect(
            UpdateAppointmentSchema.safeParse({
                sample_id: objectId,
                test_request_id: objectId,
            }).success
        ).toBe(false);
    });

    it("validates sample list filters strictly", () => {
        expect(
            FindSamplesByStatusQuerySchema.parse({ canceled: "true" }).canceled
        ).toBe(true);
        expect(
            FindSamplesByStatusQuerySchema.safeParse({ canceled: "abc" }).success
        ).toBe(false);
        expect(
            FindSamplesByStatusQuerySchema.safeParse({
                start_date: "2026-02-01",
                end_date: "2026-01-01",
            }).success
        ).toBe(false);
        expect(
            FindSamplesByStatusQuerySchema.parse({ sample_code: " SMP001 " })
                .sample_code
        ).toBe("SMP001");
    });

    it("rejects invalid dashboard stats date ranges", () => {
        expect(
            TestRequestStatsQuerySchema.safeParse({
                type: "request",
                groupBy: "day",
                startDate: "2026-02-01",
                endDate: "2026-01-01",
            }).success
        ).toBe(false);
    });
});
