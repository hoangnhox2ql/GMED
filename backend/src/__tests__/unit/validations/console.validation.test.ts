import { CreateTestResultFromConsoleSchema } from "../../../modules/console/validations/console.validation";

describe("console validation schemas", () => {
    it("allows check=true payloads without barcode or result data", () => {
        const parsed = CreateTestResultFromConsoleSchema.parse({
            check: true,
            results: {
                device_code: " ANALYZER_01 ",
            },
        });

        expect(parsed).toEqual({
            check: true,
            results: {
                device_code: "ANALYZER_01",
            },
        });
    });

    it("requires non-empty result data for real console results", () => {
        const parsed = CreateTestResultFromConsoleSchema.safeParse({
            check: false,
            results: {
                barcode: "SMP001",
                device_code: "ANALYZER_01",
                data: [],
            },
        });

        expect(parsed.success).toBe(false);
    });

    it("rejects duplicate indicator ids in a real result payload", () => {
        const parsed = CreateTestResultFromConsoleSchema.safeParse({
            check: false,
            results: {
                barcode: "SMP001",
                device_code: "ANALYZER_01",
                data: [
                    {
                        lis_lab_indicator_id: "GLU_MACHINE",
                        lab_indicator_value: "96",
                    },
                    {
                        lis_lab_indicator_id: "GLU_MACHINE",
                        lab_indicator_value: "97",
                    },
                ],
            },
        });

        expect(parsed.success).toBe(false);
    });
});
