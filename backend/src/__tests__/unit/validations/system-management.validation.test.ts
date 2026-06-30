import { Gender } from "../../../enums/gender.enum";
import {
    ChangeOldPasswordSchema,
    LoginUserSchema,
} from "../../../modules/system-management/validations/auth.validation";
import {
    CreatePermissionSchema,
    ChangePermissionStatusSchema,
} from "../../../modules/system-management/validations/permission.validation";
import {
    CreateRoleSchema,
    ChangeRoleStatusSchema,
    UpdateRoleSchema,
} from "../../../modules/system-management/validations/role.validation";
import {
    ReportTemplateSchema,
    UpdateSystemConfigSchema,
} from "../../../modules/system-management/validations/system-config.validation";
import {
    CreateUserSchema,
    FindUserQuerySchema,
} from "../../../modules/system-management/validations/user.validation";
import {
    buildSystemManagementTextSearchFilter,
    buildSystemManagementTextSearchSort,
} from "../../../modules/system-management/utils/text-search.util";
import { idSchema } from "../../../validation/objectid.validation";
import { FindQuerySchema } from "../../../validation/find-query.validation";

describe("system-management validation schemas", () => {
    it("validates auth payloads and rejects unchanged password changes", () => {
        expect(LoginUserSchema.safeParse({ username: "admin" }).success).toBe(false);

        const passwordResult = ChangeOldPasswordSchema.safeParse({
            oldPassword: "Password123!",
            newPassword: "Password123!",
        });

        expect(passwordResult.success).toBe(false);
    });

    it("validates user payloads and role/status queries", () => {
        expect(
            CreateUserSchema.safeParse({
                username: "operator",
                password: "123",
                roles: [],
                detail_user: {
                    user_code: "U001",
                    name: "Operator",
                    gender: Gender.OTHER,
                },
            }).success
        ).toBe(false);

        const validQuery = FindUserQuerySchema.parse({
            roles: "507f1f77bcf86cd799439011",
            status: "false",
        });
        expect(validQuery).toMatchObject({
            roles: ["507f1f77bcf86cd799439011"],
            status: false,
        });
        expect(FindUserQuerySchema.safeParse({ roles: "not-objectid" }).success).toBe(
            false
        );
        expect(FindUserQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
        expect(FindUserQuerySchema.safeParse({ limit: "10abc" }).success).toBe(false);
        expect(FindUserQuerySchema.safeParse({ status: "abc" }).success).toBe(false);
        expect(FindQuerySchema.safeParse({ search: "a".repeat(101) }).success).toBe(false);
        expect(idSchema.safeParse({ id: "abcdefghijkl" }).success).toBe(false);
        expect(
            CreateUserSchema.safeParse({
                username: "operator",
                password: "Password123!",
                roles: ["not-objectid"],
                detail_user: {
                    user_code: "U001",
                    name: "Operator",
                    gender: Gender.OTHER,
                },
            }).success
        ).toBe(false);
        expect(
            CreateUserSchema.safeParse({
                username: "operator",
                password: "Password123!",
                roles: ["507f1f77bcf86cd799439011"],
                detail_user: {
                    user_code: "U001",
                    name: "Operator",
                    gender: Gender.OTHER,
                    dob: "2026-02-31",
                },
            }).success
        ).toBe(false);
    });

    it("validates role and permission required fields", () => {
        expect(CreateRoleSchema.safeParse({ description: "missing name" }).success).toBe(
            false
        );
        expect(ChangeRoleStatusSchema.safeParse({ status: "true" }).success).toBe(
            false
        );
        expect(
            UpdateRoleSchema.safeParse({ permissions: ["not-objectid"] }).success
        ).toBe(false);
        expect(
            CreatePermissionSchema.safeParse({ name: "LIST_ALL_TEST_REQUESTS" })
                .success
        ).toBe(false);
        expect(
            ChangePermissionStatusSchema.safeParse({ status: true }).success
        ).toBe(true);
    });

    it("validates system config ranges, urls, and report templates", () => {
        expect(UpdateSystemConfigSchema.safeParse({ fontSize: 7 }).success).toBe(
            false
        );
        expect(
            UpdateSystemConfigSchema.safeParse({ hisEndpoint: "not-a-url" })
                .success
        ).toBe(false);
        expect(
            UpdateSystemConfigSchema.safeParse({
                fontSize: 18,
                categoryPrefix: "LIS",
                keyExpiration: 30,
                hisEndpoint: "http://localhost:8080/his",
            }).success
        ).toBe(true);
        expect(
            UpdateSystemConfigSchema.safeParse({ reportTemplate: null }).success
        ).toBe(false);
        expect(
            ReportTemplateSchema.safeParse({
                id: "template-1",
                filename: "template.docx",
            }).success
        ).toBe(false);
    });

    it("builds indexed text-search filters and text-score sort", () => {
        expect(
            buildSystemManagementTextSearchFilter('operator "admin"', {
                status: true,
                roles: ["507f1f77bcf86cd799439011"],
            })
        ).toEqual({
            $text: { $search: "\"operator\" \"admin\"" },
            status: true,
            roles: { $in: ["507f1f77bcf86cd799439011"] },
        });

        expect(buildSystemManagementTextSearchSort("operator")).toEqual({
            score: { $meta: "textScore" },
            created_at: -1,
        });

        expect(
            buildSystemManagementTextSearchSort("operator", { username: 1 })
        ).toEqual({ username: 1 });
    });
});
