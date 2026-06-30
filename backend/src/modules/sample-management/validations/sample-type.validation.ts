import { z } from "zod";
import { FindQuerySchema } from "../../../validation/find-query.validation";

const MAX_CODE_LENGTH = 50;
const MAX_NAME_LENGTH = 200;
const MAX_STORAGE_CONDITIONS_LENGTH = 500;

const NonEmptyTrimmedString = (fieldLabel: string, max: number) =>
    z
        .string()
        .trim()
        .min(1, `${fieldLabel} khong duoc de trong`)
        .max(max, `${fieldLabel} khong duoc vuot qua ${max} ky tu`);

export const FindSampleTypeQuerySchema = FindQuerySchema;

export const CreateSampleTypeSchema = z.object({
    sample_type_code: NonEmptyTrimmedString("Ma loai mau", MAX_CODE_LENGTH),
    type_name: NonEmptyTrimmedString("Ten loai mau", MAX_NAME_LENGTH),
    storage_conditions: NonEmptyTrimmedString(
        "Dieu kien bao quan",
        MAX_STORAGE_CONDITIONS_LENGTH
    ),
});

export const UpdateSampleTypeSchema = CreateSampleTypeSchema.partial();
