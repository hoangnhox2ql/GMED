import { z } from "zod";
import { WorkstationStatus } from "../enums/workstation.enum";
import { FindQuerySchema } from "../../../validation/find-query.validation";
import { WorkstationLinkSchema } from "./device.validation";

const RequiredTrimmedString = (fieldLabel: string, max = 100) =>
    z
        .string({ required_error: `${fieldLabel} không được để trống` })
        .trim()
        .min(1, `${fieldLabel} không được để trống`)
        .max(max, `${fieldLabel} không được vượt quá ${max} ký tự`);

const WorkstationStatusQuerySchema = z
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
                    message: "Trạng thái workstation không hợp lệ",
                });
                return;
            }

            const parsed = Number(status);
            if (!Object.values(WorkstationStatus).includes(parsed as any)) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Trạng thái workstation không hợp lệ",
                });
                return;
            }
        }
    })
    .transform((val) => (val ? val.split(",").map(Number) : undefined));

export const CreateWorkstationSchema = z.object({
    name: RequiredTrimmedString("Tên workstation", 100),
    workstation_link: WorkstationLinkSchema,
});

export const CreateWorkstationWithKeySchema = CreateWorkstationSchema.extend({
    key: RequiredTrimmedString("Khóa", 100),
});

export const FindWorkstationQuerySchema = FindQuerySchema.extend({
    status: WorkstationStatusQuerySchema,
});

export const UpdateWorkstationSchema = z
    .object({
        name: RequiredTrimmedString("Tên workstation", 100).optional(),
        workstation_link: WorkstationLinkSchema.optional(),
        status: z
            .union([
                z.literal(WorkstationStatus.ACTIVE),
                z.literal(WorkstationStatus.INACTIVE),
                z.literal(WorkstationStatus.PENDING),
            ])
            .optional(),
    })
    .strict();
