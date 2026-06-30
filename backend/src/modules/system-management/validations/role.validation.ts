import { z } from "zod";

import { FindQuerySchema } from "../../../validation/find-query.validation";
import { ObjectIdStringSchema } from "../../../validation/objectid.validation";

const OptionalBooleanQuerySchema = z
    .string()
    .trim()
    .optional()
    .transform((val, ctx) => {
        if (val === undefined || val === "") {
            return undefined;
        }

        const normalized = val.toLowerCase();
        if (normalized === "true") return true;
        if (normalized === "false") return false;

        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Trang thai khong hop le",
        });
        return z.NEVER;
    });

const RoleNameSchema = z.string({ required_error: "Ten vai tro la bat buoc" })
    .trim()
    .min(1, "Ten vai tro la bat buoc")
    .max(120, "Ten vai tro khong duoc vuot qua 120 ky tu");

const RoleDescriptionSchema = z.string()
    .trim()
    .max(500, "Mo ta khong duoc vuot qua 500 ky tu");

export const CreateRoleSchema = z.object({
    name: RoleNameSchema,
    grant_all: z.boolean().optional(),
    description: RoleDescriptionSchema.optional(),
});

export const UpdateRoleSchema = z.object({
    name: RoleNameSchema.optional(),
    permissions: z.array(ObjectIdStringSchema).optional(),
    grant_all: z.boolean().optional(),
    description: RoleDescriptionSchema.optional(),
});

export const ChangeRoleStatusSchema = z.object({
    status: z.boolean({ required_error: "Trang thai la bat buoc" }),
});

export const FindRoleQuerySchema = FindQuerySchema.extend({
    status: OptionalBooleanQuerySchema,
});
