import { z } from "zod";
import { FindQuerySchema } from "../../../validation/find-query.validation";

const MAX_CODE_LENGTH = 50;
const MAX_NAME_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 1000;

const NonEmptyTrimmedString = (fieldLabel: string, max: number) =>
    z
        .string()
        .trim()
        .min(1, `${fieldLabel} khong duoc de trong`)
        .max(max, `${fieldLabel} khong duoc vuot qua ${max} ky tu`);

// Optional auto-generated code: empty/whitespace coerces to undefined so the
// model's sequence plugin auto-generates it (matches the "để trống để hệ thống
// tự sinh mã" UI hint). A non-empty value is trimmed and length-checked.
const OptionalAutoCodeString = (fieldLabel: string, max: number) =>
    z
        .string()
        .trim()
        .max(max, `${fieldLabel} khong duoc vuot qua ${max} ky tu`)
        .optional()
        .transform((val) => (val ? val : undefined));

const StrictBooleanQueryParam = (fieldLabel: string) =>
    z
        .string()
        .trim()
        .optional()
        .superRefine((val, ctx) => {
            if (val === undefined || val === "") {
                return;
            }

            const normalized = val.toLowerCase();
            if (normalized !== "true" && normalized !== "false") {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `${fieldLabel} phai la true hoac false`,
                });
            }
        })
        .transform((val) => {
            if (!val) return undefined;
            return val.toLowerCase() === "true";
        });

export const FindTestCatalogueQuerySchema = FindQuerySchema.extend({
    status: StrictBooleanQueryParam("Trang thai"),
});

export const CreateTestCatalogueSchema = z.object({
    test_catalogue_code: OptionalAutoCodeString(
        "Ma danh muc dich vu",
        MAX_CODE_LENGTH
    ),
    test_catalogue_name: NonEmptyTrimmedString(
        "Ten danh muc dich vu",
        MAX_NAME_LENGTH
    ),
    description: NonEmptyTrimmedString("Mo ta", MAX_DESCRIPTION_LENGTH).optional(),
    status: z.boolean().optional(),
});

export const UpdateTestCatalogueSchema = CreateTestCatalogueSchema.partial();
