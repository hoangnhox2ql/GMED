import { z } from "zod";
import { CreateWorkstationSchema } from "../../device-management/validations/workstation.validation";

const RequiredTrimmedString = (fieldLabel: string, max = 100) =>
    z
        .string({ required_error: `${fieldLabel} không được để trống` })
        .trim()
        .min(1, `${fieldLabel} không được để trống`)
        .max(max, `${fieldLabel} không được vượt quá ${max} ký tự`);

const ResultItemSchema = z.object({
    lis_lab_indicator_id: RequiredTrimmedString("LIS lab indicator ID", 100),
    lab_indicator_value: RequiredTrimmedString("Lab indicator value", 200),
});

const ResultItemsSchema = z
    .array(ResultItemSchema)
    .min(1, "Danh sách kết quả không được để trống")
    .max(500, "Danh sách kết quả không được vượt quá 500 chỉ số")
    .superRefine((items, ctx) => {
        const seen = new Set<string>();

        for (const [index, item] of items.entries()) {
            if (seen.has(item.lis_lab_indicator_id)) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "LIS lab indicator ID bị trùng trong cùng payload",
                    path: [index, "lis_lab_indicator_id"],
                });
            }
            seen.add(item.lis_lab_indicator_id);
        }
    });

const TestResultSchema = z.object({
    barcode: RequiredTrimmedString("Mã barcode", 100),
    device_code: RequiredTrimmedString("Mã thiết bị", 100),
    data: ResultItemsSchema,
});

const CheckOnlyResultSchema = z.object({
    device_code: RequiredTrimmedString("Mã thiết bị", 100),
    barcode: RequiredTrimmedString("Mã barcode", 100).optional(),
    data: z
        .array(ResultItemSchema)
        .max(500, "Danh sách kết quả không được vượt quá 500 chỉ số")
        .optional(),
});

export const CreateTestResultFromConsoleSchema = z.union([
    z.object({
        check: z.literal(true),
        results: CheckOnlyResultSchema,
    }),
    z.object({
        check: z.literal(false).optional(),
        results: TestResultSchema,
    }),
]);

export const GetDeviceTestIndexSchema = z.object({
    barcode_id: RequiredTrimmedString("Barcode ID", 100),
    analyzer_code: RequiredTrimmedString("Analyzer code", 100),
});

export { CreateWorkstationSchema };
