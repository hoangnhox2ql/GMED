import { z } from "zod";
import { FindQuerySchema } from "../../../validation/find-query.validation";
import { KeyStatus } from "../enums/key.enum";

export const CreateKeySchema = z.object({
    quantity: z
        .number({
            required_error: "Số lượng key không được để trống",
        })
        .int("Số lượng key phải là số nguyên")
        .min(1, "Số lượng key phải lớn hơn 0")
        .max(100, "Số lượng key không được vượt quá 100"),
});

export const FindKeyQuerySchema = FindQuerySchema.extend({
    status: z
        .string()
        .trim()
        .optional()
        .superRefine((val, ctx) => {
            if (!val) {
                return;
            }

            for (const status of val.split(",")) {
                if (!/^\d+$/.test(status)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: "Trạng thái key không hợp lệ",
                    });
                    return;
                }

                const parsed = Number(status);
                if (!Object.values(KeyStatus).includes(parsed as any)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: "Trạng thái key không hợp lệ",
                    });
                    return;
                }
            }
        })
        .transform((val) => (val ? val.split(",").map(Number) : undefined)),
});

export const ExtendKeySchema = z.object({
    additional_days: z
        .number({
            required_error: "Số ngày gia hạn không được để trống",
        })
        .int("Số ngày gia hạn phải là số nguyên")
        .min(1, "Số ngày gia hạn phải lớn hơn 0")
        .max(3650, "Số ngày gia hạn không được vượt quá 3650")
        .optional(),
});
