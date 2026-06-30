import { z } from "zod";

// Schema for environment variables
export const EnvSchema = z.object({
    // Server configuration
    ALLOWED_ORIGINS: z
        .string({ required_error: "ALLOWED_ORIGINS is required" })
        .refine(
            (val) =>
                val
                    .split(",")
                    .map((url) => url.trim())
                    .every((url) => {
                        try {
                            new URL(url);
                            return true;
                        } catch {
                            return false;
                        }
                    }),
            { message: "ALLOWED_ORIGINS must be a comma-separated list of valid URLs" }
        ),
    PORT: z
        .string({ required_error: "PORT is required" })
        .refine((val) => !isNaN(Number(val)) && Number(val) > 0, {
            message: "PORT must be a valid number greater than 0",
        }),

    NODE_ENV: z.enum(["dev", "prod", "production"], {
        required_error: "NODE_ENV is required",
    }),

    // Database configuration
    MONGO_DB_URI: z.string({ required_error: "MONGO_DB_URI is required" }),

    // JWT configuration
    JWT: z.string({ required_error: "JWT secret is required" }),
    JWT_EXPIRATION: z.string({
        required_error: "JWT_EXPIRATION is required (e.g., '1h', '1d')",
    }).default('1h'),
    JWT_REFRESH: z.string({ required_error: "JWT Refresh token secret is required" }),
    JWT_REFRESH_EXPIRATION: z.string({
        required_error: "JWT_REFRESH_EXPIRATION is required (e.g., '1d')",
    }).default('1d'),

    BODY_LIMIT: z.string().default("1mb"),
    LOG_DIR: z.string().optional().default("logs"),
    TRUST_PROXY: z.string().optional().default("false"),
    OUTBOUND_HTTP_TIMEOUT_MS: z
        .string()
        .optional()
        .refine((val) => val === undefined || (!isNaN(Number(val)) && Number(val) > 0), {
            message: "OUTBOUND_HTTP_TIMEOUT_MS must be a positive number",
        }),
    OUTBOUND_HTTP_ALLOWED_HOSTS: z.string().optional().default(""),
    OUTBOUND_HTTP_ALLOW_PRIVATE_NETWORKS: z.string().optional(),
    MONGO_SERVER_SELECTION_TIMEOUT_MS: z
        .string()
        .optional()
        .refine((val) => val === undefined || (!isNaN(Number(val)) && Number(val) > 0), {
            message: "MONGO_SERVER_SELECTION_TIMEOUT_MS must be a positive number",
        }),
    MONGO_MAX_POOL_SIZE: z
        .string()
        .optional()
        .refine((val) => val === undefined || (!isNaN(Number(val)) && Number(val) > 0), {
            message: "MONGO_MAX_POOL_SIZE must be a positive number",
        }),
    MONGO_MIN_POOL_SIZE: z
        .string()
        .optional()
        .refine((val) => val === undefined || (!isNaN(Number(val)) && Number(val) >= 0), {
            message: "MONGO_MIN_POOL_SIZE must be zero or a positive number",
        }),
    MONGO_AUTO_INDEX: z.string().optional(),
    REPORT_PDF_MAX_CONCURRENCY: z
        .string()
        .optional()
        .refine(
            (val) =>
                val === undefined ||
                (Number.isInteger(Number(val)) && Number(val) >= 1),
            { message: "REPORT_PDF_MAX_CONCURRENCY must be an integer >= 1" }
        ),
    REPORT_PDF_TIMEOUT_MS: z
        .string()
        .optional()
        .refine(
            (val) => val === undefined || (!isNaN(Number(val)) && Number(val) > 0),
            { message: "REPORT_PDF_TIMEOUT_MS must be a positive number" }
        ),
    RATE_LIMIT_WINDOW_MS: z
        .string()
        .optional()
        .refine((val) => val === undefined || (!isNaN(Number(val)) && Number(val) > 0), {
            message: "RATE_LIMIT_WINDOW_MS must be a positive number",
        }),
    RATE_LIMIT_MAX: z
        .string()
        .optional()
        .refine((val) => val === undefined || (!isNaN(Number(val)) && Number(val) > 0), {
            message: "RATE_LIMIT_MAX must be a positive number",
        }),
    AUTH_RATE_LIMIT_WINDOW_MS: z
        .string()
        .optional()
        .refine((val) => val === undefined || (!isNaN(Number(val)) && Number(val) > 0), {
            message: "AUTH_RATE_LIMIT_WINDOW_MS must be a positive number",
        }),
    AUTH_RATE_LIMIT_MAX: z
        .string()
        .optional()
        .refine((val) => val === undefined || (!isNaN(Number(val)) && Number(val) > 0), {
            message: "AUTH_RATE_LIMIT_MAX must be a positive number",
        }),
    FONT_SIZE: z
        .string()
        .optional()
        .default("14")
        .refine((val) => {
            const parsed = Number(val);
            return Number.isInteger(parsed) && parsed >= 8 && parsed <= 32;
        }, { message: "FONT_SIZE must be an integer between 8 and 32" }),
    CATEGORY_PREFIX: z
        .string()
        .trim()
        .min(1)
        .max(10)
        .optional()
        .default("CAT"),
    KEY_EXPIRATION: z
        .string()
        .optional()
        .default("30")
        .refine((val) => {
            const parsed = Number(val);
            return Number.isInteger(parsed) && parsed >= 1;
        }, { message: "KEY_EXPIRATION must be a positive integer" }),
    HIS_ENDPOINT: z
        .string()
        .optional()
        .default("")
        .refine((val) => {
            if (!val) return true;
            try {
                new URL(val);
                return true;
            } catch {
                return false;
            }
        }, { message: "HIS_ENDPOINT must be a valid URL" }),
    REPORT_TEMPLATE: z
        .string()
        .optional()
        .default("")
        .refine((val) => {
            if (!val) return true;
            const normalized = val.replace(/\\/g, "/");
            const basename = normalized.split("/").pop() ?? "";
            return /^[A-Za-z0-9_.-]+\.docx$/.test(basename);
        }, {
            message: "REPORT_TEMPLATE must reference a DOCX filename",
        }),
    HIS_HMAC_SECRET: z.string().optional().default(""),
    HIS_HMAC_CLIENT_ID: z.string().optional().default(""),
    HIS_MOCK_ENABLED: z.string().optional().default("false"),
});

export type EnvConfig = z.infer<typeof EnvSchema>;
