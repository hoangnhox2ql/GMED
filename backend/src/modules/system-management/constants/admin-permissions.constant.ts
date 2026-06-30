import { Permissions } from "../../../enums/permissions.enum";

export const ADMIN_CRITICAL_PERMISSIONS = [
    Permissions.MANAGE_SYSTEM_CONFIG,
    Permissions.ADD_PERMISSION,
    Permissions.EDIT_PERMISSION,
    Permissions.CHANGE_STATUS_PERMISSION,
    Permissions.ADD_ROLE,
    Permissions.EDIT_ROLE,
    Permissions.CHANGE_STATUS_ROLE,
    Permissions.ADD_USER,
    Permissions.EDIT_USER,
    Permissions.CHANGE_STATUS_USER,
] as const;

export const ADMIN_CRITICAL_PERMISSION_SET = new Set<string>(
    ADMIN_CRITICAL_PERMISSIONS
);
