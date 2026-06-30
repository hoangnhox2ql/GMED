import { z } from "zod";

import { Gender } from "../../../enums/gender.enum";
import {
  FindQuerySchema,
} from "../../../validation/find-query.validation";
import { ObjectIdStringSchema } from "../../../validation/objectid.validation";
import { parseStrictDate } from "../utils/date-parse.util";

const StrictOptionalDateSchema = z
  .any()
  .optional()
  .transform((value, ctx) => {
    try {
      return parseStrictDate(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Ngay sinh khong hop le",
      });
      return z.NEVER;
    }
  });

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

const UsernameSchema = z.string({ required_error: "Ten tai khoan la bat buoc" })
  .trim()
  .min(1, "Ten tai khoan la bat buoc")
  .max(100, "Ten tai khoan khong duoc vuot qua 100 ky tu");

const UserCodeSchema = z.string({ required_error: "Ma nhan su la bat buoc" })
  .trim()
  .min(1, "Ma nhan su la bat buoc")
  .max(100, "Ma nhan su khong duoc vuot qua 100 ky tu");

const DisplayNameSchema = z.string({ required_error: "Ten la bat buoc" })
  .trim()
  .min(1, "Ten la bat buoc")
  .max(255, "Ten khong duoc vuot qua 255 ky tu");

const OptionalDisplayNameSchema = z.string()
  .trim()
  .min(1, "Ten khong duoc de trong")
  .max(255, "Ten khong duoc vuot qua 255 ky tu");

const OptionalShortStringSchema = z.string()
  .trim()
  .max(500, "Gia tri khong duoc vuot qua 500 ky tu");

export const CreateUserSchema = z.object({
  username: UsernameSchema,
  password: z.string({ required_error: "Mat khau la bat buoc" }).min(
    6,
    "Mat khau phai co it nhat 6 ky tu"
  ),
  roles: z.array(ObjectIdStringSchema).min(1, "It nhat mot vai tro"),
  detail_user: z.object({
    user_code: UserCodeSchema,
    name: DisplayNameSchema,
    dob: StrictOptionalDateSchema,
    address: OptionalShortStringSchema.optional(),
    gender: z.nativeEnum(Gender, { required_error: "Gioi tinh la bat buoc" }),
    avatar: OptionalShortStringSchema.optional(),
  }),
});

export const UpdateUserSchema = z.object({
  password: z.string().min(6, "Mat khau phai co it nhat 6 ky tu").optional(),
  roles: z.array(ObjectIdStringSchema).min(1, "It nhat mot vai tro").optional(),
  detail_user: z.object({
    user_code: UserCodeSchema.optional(),
    name: OptionalDisplayNameSchema.optional(),
    dob: StrictOptionalDateSchema,
    address: OptionalShortStringSchema.optional(),
    gender: z.nativeEnum(Gender).optional(),
    avatar: OptionalShortStringSchema.optional(),
  }).optional(),
});

export const ChangeUserStatusSchema = z.object({
  status: z.boolean({ required_error: "Trang thai la bat buoc" }),
});

export const ChangeManyUserStatusSchema = z.object({
  userIds: z.array(ObjectIdStringSchema).min(1, "It nhat mot nguoi dung"),
  status: z.boolean({ required_error: "Trang thai la bat buoc" }),
});

export const FindUserQuerySchema = FindQuerySchema.extend({
  roles: z.string()
    .trim()
    .optional()
    .transform((val) =>
      val ? val.split(",").map((item) => item.trim()) : undefined
    )
    .refine(
      (val) =>
        val === undefined ||
        val.every((roleId) => ObjectIdStringSchema.safeParse(roleId).success),
      {
        message: "Ma vai tro khong hop le",
      }
    ),
  status: OptionalBooleanQuerySchema,
});
