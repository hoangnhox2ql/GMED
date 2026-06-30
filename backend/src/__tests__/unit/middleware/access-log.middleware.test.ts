import { sanitizeRequestBodyForAccessLog } from "../../../middleware/access_log.middleware";
import {
    sanitizeAccessHistoryApi,
    sanitizeAccessHistoryForResponse,
    sanitizeStoredAccessHistoryRequestBody,
    summarizeAccessHistoryQueryFields,
} from "../../../modules/system-management/utils/access-history-redaction.util";

describe("access log request body sanitizer", () => {
    it("fully redacts config, auth, and user request bodies before storage", () => {
        const body = sanitizeRequestBodyForAccessLog({
            method: "POST",
            originalUrl: "/api/config/hisEndpoint",
            url: "/api/config/hisEndpoint",
            body: {
                value: "http://secret.local",
                nested: {
                    hisEndpoint: "http://nested-secret.local",
                    password: "Password123!",
                },
            },
            is: jest.fn().mockReturnValue(false),
        } as any);

        expect(body).toEqual({ redacted: true });

        expect(
            sanitizeRequestBodyForAccessLog({
                method: "POST",
                originalUrl: "/api/auth/login",
                url: "/api/auth/login",
                body: { username: "admin", password: "Password123!" },
                is: jest.fn().mockReturnValue(false),
            } as any)
        ).toEqual({ redacted: true });

        expect(
            sanitizeRequestBodyForAccessLog({
                method: "POST",
                originalUrl: "/api/users",
                url: "/api/users",
                body: { detail_user: { address: "Sensitive Address" } },
                is: jest.fn().mockReturnValue(false),
            } as any)
        ).toEqual({ redacted: true });

        expect(
            sanitizeRequestBodyForAccessLog({
                method: "POST",
                originalUrl: "/api/console/test-results",
                url: "/api/console/test-results",
                body: {
                    check: false,
                    results: {
                        barcode: "SMP001",
                        device_code: "ANALYZER_01",
                        data: [
                            {
                                lis_lab_indicator_id: "GLU",
                                lab_indicator_value: "96",
                            },
                        ],
                    },
                },
                is: jest.fn().mockReturnValue(false),
            } as any)
        ).toEqual({ redacted: true });
    });

    it("does not log multipart body or file metadata", () => {
        const body = sanitizeRequestBodyForAccessLog({
            method: "POST",
            originalUrl: "/api/config/report-template",
            url: "/api/config/report-template",
            body: {
                templateName: "template",
                displayName: "Template",
            },
            file: {
                originalname: "template.docx",
                path: "uploads/templates/template.docx",
            },
            is: jest.fn().mockReturnValue(true),
        } as any);

        expect(body).toEqual({
            redacted: true,
        });
    });

    it("stores only field names for role and permission request bodies", () => {
        expect(
            sanitizeRequestBodyForAccessLog({
                method: "POST",
                originalUrl: "/api/roles",
                url: "/api/roles",
                body: { name: "operator", permissions: ["id"], grant_all: false },
                is: jest.fn().mockReturnValue(false),
            } as any)
        ).toEqual({
            redacted: true,
            fields: ["grant_all", "name", "permissions"],
        });
    });

    it("redacts stored sensitive history for responses and cleanup", () => {
        expect(
            sanitizeStoredAccessHistoryRequestBody(
                {
                    value: "http://secret.local",
                    nested: { token: "secret-token" },
                },
                "/api/config/hisEndpoint"
            )
        ).toEqual({ redacted: true });

        expect(
            sanitizeStoredAccessHistoryRequestBody(
                {
                    detail_user: {
                        name: "Sensitive User",
                        address: "Sensitive Address",
                    },
                },
                "/api/users"
            )
        ).toEqual({ redacted: true });
    });

    it("normalizes audit URLs and stores only query field names", () => {
        expect(
            sanitizeAccessHistoryApi("/api/users?search=sensitive-name&page=1")
        ).toBe("/api/users");
        expect(
            summarizeAccessHistoryQueryFields({
                search: "sensitive-name",
                page: "1",
                "bad key": "ignored",
            } as any)
        ).toEqual(["page", "search"]);

        const responseHistory = sanitizeAccessHistoryForResponse({
            api: "/api/config/hisEndpoint?value=http://secret.local",
            miscellany: {
                status: 200,
                request_body: { value: "http://secret.local" },
            },
        });

        expect(responseHistory.api).toBe("/api/config/:key");
        expect(responseHistory.miscellany.request_body).toEqual({ redacted: true });
    });
});
