import { Request } from "express";

const BODY_LOG_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MAX_BODY_LOG_LENGTH = 4000;
const FULL_REDACT_API_PREFIXES = [
    "/api/auth",
    "/api/users",
    "/api/config",
    "/api/console",
];
const FIELD_SUMMARY_API_PREFIXES = [
    "/api/roles",
    "/api/permissions",
    "/api/test-requests",
    "/api/test-results",
    "/api/patients",
    "/api/his",
];

export const MULTIPART_REDACTED_BODY = {
    redacted: true,
};

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const QUERY_FIELD_NAME_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/;

export const sanitizeAccessHistoryApi = (api?: string) => {
    return (api ?? "").split("?")[0];
};

const redactSensitivePathParams = (api?: string) => {
    const sanitizedApi = sanitizeAccessHistoryApi(api);
    return sanitizedApi
        .replace(/^\/api\/his\/[^/]+$/i, "/api/his/:hisCode")
        .replace(/^\/api\/test-requests\/[^/]+\/samples\/[^/]+$/i, "/api/test-requests/:id/samples/:sampleCode")
        .replace(/^\/api\/config\/[^/]+$/i, "/api/config/:key")
        .replace(/^\/api\/download\/templates\/[^/]+$/i, "/api/download/templates/:fileName")
        .replace(/\/[0-9a-f]{24}(?=\/|$)/gi, "/:id")
        .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?=\/|$)/gi, "/:id");
};

export const buildAccessHistoryRouteTemplate = (req: Request) => {
    const routePath = req.route?.path;
    if (typeof routePath === "string" && routePath.length > 0) {
        const baseUrl = req.baseUrl || "";
        if (!baseUrl && (req.originalUrl || req.url || "").startsWith("/api/")) {
            return redactSensitivePathParams(req.originalUrl || req.url);
        }
        return routePath === "/" ? baseUrl || "/" : `${baseUrl}${routePath}`;
    }

    return redactSensitivePathParams(req.originalUrl || req.url);
};

const matchesApiPrefix = (api: string | undefined, prefix: string) => {
    const normalizedApi = sanitizeAccessHistoryApi(api);
    return normalizedApi === prefix || normalizedApi.startsWith(`${prefix}/`);
};

export const summarizeAccessHistoryQueryFields = (
    query?: Request["query"]
) => {
    const fields = Object.keys(query ?? {})
        .filter((field) => QUERY_FIELD_NAME_PATTERN.test(field))
        .sort();

    return fields.length > 0 ? fields : undefined;
};

const shouldFullyRedactBody = (api?: string) => {
    return FULL_REDACT_API_PREFIXES.some((prefix) => matchesApiPrefix(api, prefix));
};

const shouldSummarizeBodyFields = (api?: string) => {
    return FIELD_SUMMARY_API_PREFIXES.some((prefix) => matchesApiPrefix(api, prefix));
};

const isMultipartRequest = (req: Request) => {
    return Boolean(
        req.is("multipart/form-data") ||
        (req as any).file ||
        (req as any).files
    );
};

const isRedactedSummary = (value: unknown) => {
    return (
        isPlainObject(value) &&
        value.redacted === true &&
        Object.keys(value).every((key) => ["redacted", "fields"].includes(key)) &&
        (
            value.fields === undefined ||
            (
                Array.isArray(value.fields) &&
                value.fields.every((field) => typeof field === "string")
            )
        )
    );
};

const summarizeBodyFields = (body: unknown) => {
    if (!isPlainObject(body)) {
        return { redacted: true };
    }

    return {
        redacted: true,
        fields: Object.keys(body).sort(),
    };
};

export const sanitizeAccessHistoryRequestBody = (
    body: unknown,
    api?: string
) => {
    if (body == null) {
        return body;
    }

    if (shouldFullyRedactBody(api)) {
        return MULTIPART_REDACTED_BODY;
    }

    if (isRedactedSummary(body)) {
        return body;
    }

    if (shouldSummarizeBodyFields(api)) {
        return summarizeBodyFields(body);
    }

    return MULTIPART_REDACTED_BODY;
};

export const sanitizeRequestBodyForAccessLog = (req: Request) => {
    if (!BODY_LOG_METHODS.has(req.method)) {
        return null;
    }

    if (isMultipartRequest(req)) {
        return MULTIPART_REDACTED_BODY;
    }

    const api = req.originalUrl || req.url || "";
    return sanitizeAccessHistoryRequestBody(req.body, api);
};

export const sanitizeStoredAccessHistoryRequestBody = (
    body: unknown,
    api?: string
) => {
    if (body == null) {
        return body;
    }

    return sanitizeAccessHistoryRequestBody(body, api);
};

export const sanitizeAccessHistoryForResponse = <T extends Record<string, any>>(
    history: T
): T => {
    const plainHistory =
        typeof (history as any).toObject === "function"
            ? (history as any).toObject()
            : { ...history };

    const sanitizedApi = redactSensitivePathParams(plainHistory.api);
    const sanitizedRouteTemplate = redactSensitivePathParams(
        plainHistory.route_template ?? sanitizedApi
    );
    const miscellany = plainHistory.miscellany;
    if (!isPlainObject(miscellany) || !("request_body" in miscellany)) {
        return {
            ...plainHistory,
            api: sanitizedApi,
            route_template: sanitizedRouteTemplate,
        };
    }

    return {
        ...plainHistory,
        api: sanitizedApi,
        route_template: sanitizedRouteTemplate,
        miscellany: {
            ...miscellany,
            request_body: sanitizeStoredAccessHistoryRequestBody(
                miscellany.request_body,
                sanitizedApi
            ),
        },
    };
};

export const truncateForAccessLog = (value: unknown) => {
    if (value == null) {
        return value;
    }

    const serialized =
        typeof value === "string" ? value : JSON.stringify(value);

    if (serialized.length <= MAX_BODY_LOG_LENGTH) {
        return value;
    }

    return {
        truncated: true,
        length: serialized.length,
        preview: serialized.slice(0, MAX_BODY_LOG_LENGTH),
    };
};
