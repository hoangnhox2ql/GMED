import { z } from "zod";

const MAX_PAGE_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;
const MAX_SORT_LENGTH = 200;

const StrictPositiveIntegerQueryParam = (
    fieldLabel: string,
    max?: number
) =>
    z
        .string()
        .trim()
        .optional()
        .superRefine((val, ctx) => {
            if (val === undefined || val === "") {
                return;
            }

            if (!/^\d+$/.test(val)) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `${fieldLabel} phai la so nguyen`,
                });
                return;
            }

            const parsed = Number(val);
            if (!Number.isSafeInteger(parsed) || parsed <= 0) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `${fieldLabel} phai lon hon 0`,
                });
            }

            if (max !== undefined && parsed > max) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `${fieldLabel} khong duoc vuot qua ${max}`,
                });
            }
        })
        .transform((val) => (val ? Number(val) : undefined));

export const FindQuerySchema = z.object({
    page: StrictPositiveIntegerQueryParam("Trang"),
    limit: StrictPositiveIntegerQueryParam("Gioi han trang", MAX_PAGE_LIMIT),
    sort: z
        .string()
        .trim()
        .max(MAX_SORT_LENGTH, `Sap xep khong duoc vuot qua ${MAX_SORT_LENGTH} ky tu`)
        .optional()
        .transform((val) =>
            val ? val.split(",").map((item) => item.trim()) : undefined
        ),
    search: z
        .string()
        .trim()
        .max(MAX_SEARCH_LENGTH, `Tu khoa tim kiem khong duoc vuot qua ${MAX_SEARCH_LENGTH} ky tu`)
        .optional()
        .transform((val) => (val ? val : undefined)),
});
