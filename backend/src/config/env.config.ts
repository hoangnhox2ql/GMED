import dotenv from "dotenv";
import { ZodError } from "zod";
import { EnvConfig, EnvSchema } from "../validation/env.validation";

dotenv.config({ path: ".env" });

export type RuntimeEnvConfig = {
    port: number;
    env: EnvConfig["NODE_ENV"];
    MONGO_DB_URI: string;
    allowedOrigins: string[];
    bodyLimit: string;
    logDir: string;
    trustProxy: boolean | number | string;
    outboundHttp: {
        timeoutMs: number;
        allowedHosts: string[];
        allowPrivateNetworks: boolean;
    };
    mongo: {
        serverSelectionTimeoutMS: number;
        maxPoolSize: number;
        minPoolSize: number;
        autoIndex: boolean;
    };
    rateLimit: {
        windowMs: number;
        max: number;
        authWindowMs: number;
        authMax: number;
    };
    his: {
        hmacSecret: string;
        hmacClientId: string;
        mockEnabled: boolean;
    };
    system: {
        fontSize: number;
        categoryPrefix: string;
        keyExpiration: number;
        hisEndpoint: string;
        reportTemplate: string | null;
    };
    report: {
        pdfMaxConcurrency: number;
        pdfTimeoutMs: number;
    };
    jwtconfig: {
        accessSecret: string;
        accessExpiration: string;
        refreshAccessSecret: string;
        refreshAccessExpiration: string;
    };
};

let cachedEnvConfig: RuntimeEnvConfig | null = null;

const parseTrustProxy = (value: string): RuntimeEnvConfig["trustProxy"] => {
    const normalized = value.trim().toLowerCase();
    if (!normalized || normalized === "false") {
        return false;
    }
    if (normalized === "true") {
        return true;
    }
    if (/^\d+$/.test(normalized)) {
        return Number(normalized);
    }
    return value.trim();
};

const toDocxBasename = (value: string) => {
    if (!value) {
        return null;
    }

    return value.replace(/\\/g, "/").split("/").pop() || null;
};

const parseBoolean = (value: string | undefined, fallback: boolean) => {
    if (value === undefined) {
        return fallback;
    }

    return value.trim().toLowerCase() === "true";
};

const buildEnvConfig = (envVars: EnvConfig): RuntimeEnvConfig => ({
    port: +envVars.PORT,
    env: envVars.NODE_ENV,
    MONGO_DB_URI: envVars.MONGO_DB_URI,
    allowedOrigins: envVars.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()),
    bodyLimit: envVars.BODY_LIMIT,
    logDir: envVars.LOG_DIR,
    trustProxy: parseTrustProxy(envVars.TRUST_PROXY),
    outboundHttp: {
        timeoutMs: Number(envVars.OUTBOUND_HTTP_TIMEOUT_MS) || 5000,
        allowedHosts: envVars.OUTBOUND_HTTP_ALLOWED_HOSTS
            ? envVars.OUTBOUND_HTTP_ALLOWED_HOSTS.split(",")
                .map((host) => host.trim().toLowerCase())
                .filter(Boolean)
            : [],
        allowPrivateNetworks: parseBoolean(
            envVars.OUTBOUND_HTTP_ALLOW_PRIVATE_NETWORKS,
            !isProductionEnv(envVars.NODE_ENV)
        ),
    },
    mongo: {
        serverSelectionTimeoutMS: Number(envVars.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 10000,
        maxPoolSize: Number(envVars.MONGO_MAX_POOL_SIZE) || 20,
        minPoolSize: Number(envVars.MONGO_MIN_POOL_SIZE) || 0,
        // Best practice: build indexes explicitly (migrations / ensure-index scripts) in
        // production. Defaults off in prod, on in dev; override with MONGO_AUTO_INDEX.
        autoIndex: parseBoolean(
            envVars.MONGO_AUTO_INDEX,
            !isProductionEnv(envVars.NODE_ENV)
        ),
    },
    rateLimit: {
        windowMs: Number(envVars.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
        max: Number(envVars.RATE_LIMIT_MAX) || 10000,
        authWindowMs: Number(envVars.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
        authMax: Number(envVars.AUTH_RATE_LIMIT_MAX) || 100,
    },
    his: {
        hmacSecret: envVars.HIS_HMAC_SECRET,
        hmacClientId: envVars.HIS_HMAC_CLIENT_ID,
        mockEnabled: parseBoolean(envVars.HIS_MOCK_ENABLED, false),
    },
    system: {
        fontSize: Number(envVars.FONT_SIZE),
        categoryPrefix: envVars.CATEGORY_PREFIX,
        keyExpiration: Number(envVars.KEY_EXPIRATION),
        hisEndpoint: envVars.HIS_ENDPOINT,
        reportTemplate: toDocxBasename(envVars.REPORT_TEMPLATE),
    },
    report: {
        pdfMaxConcurrency: Number(envVars.REPORT_PDF_MAX_CONCURRENCY) || 2,
        pdfTimeoutMs: Number(envVars.REPORT_PDF_TIMEOUT_MS) || 60000,
    },
    jwtconfig: {
        accessSecret: envVars.JWT,
        accessExpiration: envVars.JWT_EXPIRATION,
        refreshAccessSecret: envVars.JWT_REFRESH,
        refreshAccessExpiration: envVars.JWT_REFRESH_EXPIRATION,
    },
});

const MIN_SECRET_LENGTH = 32;
const PLACEHOLDER_SECRET = /change[-_ ]?me/i;

const isWeakSecret = (value: string | undefined): boolean =>
    !value || value.length < MIN_SECRET_LENGTH || PLACEHOLDER_SECRET.test(value);

const assertStrongProductionSecrets = (config: RuntimeEnvConfig) => {
    const { accessSecret, refreshAccessSecret } = config.jwtconfig;

    if (isWeakSecret(accessSecret)) {
        throw new Error(
            `JWT secret is too weak in production: use a random value of at least ${MIN_SECRET_LENGTH} characters and not a 'change-me' placeholder`
        );
    }
    if (isWeakSecret(refreshAccessSecret)) {
        throw new Error(
            `JWT_REFRESH secret is too weak in production: use a random value of at least ${MIN_SECRET_LENGTH} characters and not a 'change-me' placeholder`
        );
    }
    if (accessSecret === refreshAccessSecret) {
        throw new Error(
            "JWT and JWT_REFRESH must be different secrets in production"
        );
    }
    if (isWeakSecret(config.his.hmacSecret)) {
        throw new Error(
            `HIS_HMAC_SECRET is too weak in production: use a random value of at least ${MIN_SECRET_LENGTH} characters and not a 'change-me' placeholder`
        );
    }
};

export const validateEnv = () => {
    if (cachedEnvConfig) {
        return cachedEnvConfig;
    }

    try {
        const envVars: EnvConfig = EnvSchema.parse(process.env);
        cachedEnvConfig = buildEnvConfig(envVars);
        if (
            isProductionEnv(cachedEnvConfig.env) &&
            cachedEnvConfig.outboundHttp.allowedHosts.length === 0
        ) {
            console.warn(
                "OUTBOUND_HTTP_ALLOWED_HOSTS is empty in production; outbound HTTP allowlist is not enforced."
            );
        }
        if (
            isProductionEnv(cachedEnvConfig.env) &&
            (!cachedEnvConfig.his.hmacSecret || !cachedEnvConfig.his.hmacClientId)
        ) {
            throw new Error(
                "HIS_HMAC_SECRET and HIS_HMAC_CLIENT_ID are required in production"
            );
        }
        if (isProductionEnv(cachedEnvConfig.env)) {
            assertStrongProductionSecrets(cachedEnvConfig);
        }
        return cachedEnvConfig;
    } catch (error) {
        if (error instanceof ZodError) {
            console.error("Validation failed:", error.errors);
        } else {
            console.error("Error parsing environment variables:", error);
        }
        throw error;
    }
};

export const getEnvConfig = validateEnv;

export const isProductionEnv = (env = process.env.NODE_ENV) =>
    env === "prod" || env === "production";

export const resetEnvConfigForTests = () => {
    cachedEnvConfig = null;
};
