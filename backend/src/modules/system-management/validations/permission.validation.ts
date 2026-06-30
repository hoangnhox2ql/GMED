import { boolean, object, string } from "zod";

import { Permissions } from "../../../enums/permissions.enum";

const permissionValues = new Set<string>(Object.values(Permissions));

export const isPermissionName = (name: string): name is Permissions => {
    return permissionValues.has(name);
};

export const PermissionNameSchema = string({ required_error: "Ten quyen la bat buoc" })
    .trim()
    .min(1, "Ten quyen la bat buoc")
    .max(120, "Ten quyen khong duoc vuot qua 120 ky tu")
    .refine((name) => isPermissionName(name), {
        message: "Ten quyen phai nam trong Permissions enum",
    });

const PermissionDescriptionSchema = string({ required_error: "Mo ta la bat buoc" })
    .trim()
    .min(1, "Mo ta la bat buoc")
    .max(500, "Mo ta khong duoc vuot qua 500 ky tu");

export const CreatePermissionSchema = object({
    name: PermissionNameSchema,
    description: PermissionDescriptionSchema,
});

export const UpdatePermissionSchema = object({
    description: PermissionDescriptionSchema,
});

export const ChangePermissionStatusSchema = object({
    status: boolean({ required_error: "Trang thai la bat buoc" }),
});
