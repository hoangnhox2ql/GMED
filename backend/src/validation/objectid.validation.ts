import { object, string } from "zod";

const OBJECT_ID_HEX_PATTERN = /^[0-9a-fA-F]{24}$/;

export const isStrictObjectId = (value: string) => {
    return OBJECT_ID_HEX_PATTERN.test(value);
};

export const ObjectIdStringSchema = string().refine((val) => isStrictObjectId(val), {
    message: "ID khong hop le",
});

export const idSchema = object({
    id: string({ required_error: "ID khong duoc de trong" }).refine(
        (val) => isStrictObjectId(val),
        { message: "ID khong hop le" }
    ),
});
