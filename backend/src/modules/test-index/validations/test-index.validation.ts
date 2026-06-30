import { z } from "zod";
import { FindQuerySchema } from "../../../validation/find-query.validation";

const MAX_CODE_LENGTH = 100;
const MAX_NAME_LENGTH = 200;
const MAX_ALIAS_LENGTH = 100;

const NonEmptyTrimmedString = (fieldLabel: string, max: number) =>
    z
        .string({ required_error: `${fieldLabel} khong duoc de trong` })
        .trim()
        .min(1, `${fieldLabel} khong duoc de trong`)
        .max(max, `${fieldLabel} khong duoc vuot qua ${max} ky tu`);

const OptionalTrimmedString = (fieldLabel: string, max: number) =>
    z
        .string()
        .trim()
        .max(max, `${fieldLabel} khong duoc vuot qua ${max} ky tu`)
        .optional()
        .transform((val) => (val ? val : undefined));

export const FindTestIndexQuerySchema = FindQuerySchema;

export const CreateTestIndexSchema = z.object({
    test_index_code: NonEmptyTrimmedString(
        "Ma chi so xet nghiem",
        MAX_CODE_LENGTH
    ),
    index_name: NonEmptyTrimmedString("Ten chi so xet nghiem", MAX_NAME_LENGTH),
    alias: OptionalTrimmedString("Alias", MAX_ALIAS_LENGTH),
});

export const UpdateTestIndexSchema = z.object({
    test_index_code: NonEmptyTrimmedString(
        "Ma chi so xet nghiem",
        MAX_CODE_LENGTH
    ).optional(),
    index_name: NonEmptyTrimmedString(
        "Ten chi so xet nghiem",
        MAX_NAME_LENGTH
    ).optional(),
    alias: OptionalTrimmedString("Alias", MAX_ALIAS_LENGTH),
});
