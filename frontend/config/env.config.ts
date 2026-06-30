import { ZodError } from "zod";
import { EnvConfig, EnvSchema } from "../validation/env.validation";

// Browser runtime override: the root layout inlines window.__ENV from the server's
// RUNTIME_API_BASE_URL at request time, so a single frontend build can target any
// environment (set RUNTIME_API_BASE_URL at container runtime) without rebuilding.
// Falls back to the build-time NEXT_PUBLIC_API_BASE_URL when not present.
const runtimeClientApiBase = (): string | undefined => {
    if (typeof window === "undefined") return undefined;
    const w = window as unknown as { __ENV?: { API_BASE_URL?: string } };
    const url = w.__ENV?.API_BASE_URL;
    return url && url.length > 0 ? url : undefined;
};

// Client-side environment validation function
const validateClientEnv = () => {
    try {
        // For client-side, we only validate NEXT_PUBLIC_ variables
        const clientEnvVars = {
            NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
            NEXT_PUBLIC_LOGIN_PAGE: process.env.NEXT_PUBLIC_LOGIN_PAGE,
            NEXT_PUBLIC_DEBUG: process.env.NEXT_PUBLIC_DEBUG,
        };

        // Validate only the client-side variables
        const validatedEnv = EnvSchema.pick({
            NEXT_PUBLIC_API_BASE_URL: true,
            NEXT_PUBLIC_LOGIN_PAGE: true,
            NEXT_PUBLIC_DEBUG: true,
        }).parse(clientEnvVars);

        return {
            port: 3000, // Default for client-side
            nodeEnv: "development", // Default for client-side
            debug: validatedEnv.NEXT_PUBLIC_DEBUG, // This is already a boolean from the transform
            apiBaseUrl: runtimeClientApiBase() || validatedEnv.NEXT_PUBLIC_API_BASE_URL,
            loginPage: validatedEnv.NEXT_PUBLIC_LOGIN_PAGE,
            ipAllowed: ["localhost"], // Default for client-side
        };
    } catch (error) {
        if (error instanceof ZodError) {
            console.error("❌ Client-side environment validation failed:");
            error.errors.forEach((err) => {
                console.error(`- ${err.path.join(".")}: ${err.message}`);
            });
        } else {
            console.error("❌ Unexpected error in client-side environment validation:", error);
        }

        // Return default values for client-side
        return {
            port: 3000,
            nodeEnv: "development",
            debug: false,
            apiBaseUrl: runtimeClientApiBase() || "http://localhost:8080/api",
            loginPage: "/login",
            ipAllowed: ["localhost"],
        };
    }
};

// Server-side environment validation function (only used in Node.js)
const validateServerEnv = () => {
    try {
        // Parse and validate environment variables
        const envVars: EnvConfig = EnvSchema.parse(process.env);

        return {
            port: +envVars.PORT || 3000,
            nodeEnv: envVars.NODE_ENV || "development",
            debug: envVars.NEXT_PUBLIC_DEBUG, // This is already a boolean from the transform
            apiBaseUrl: envVars.NEXT_PUBLIC_API_BASE_URL,
            loginPage: envVars.NEXT_PUBLIC_LOGIN_PAGE,
            ipAllowed: envVars.IP_ALLOWED?.split(',').map(ip => ip.trim()) || ['localhost'],
        };
    } catch (error) {
        if (error instanceof ZodError) {
            console.error("❌ Server-side validation failed. Missing or invalid environment variables:");
            error.errors.forEach((err) => {
                console.error(`- ${err.path.join(".")}: ${err.message}`);
            });
        } else {
            console.error("❌ Unexpected error parsing environment variables:", error);
        }

        throw new Error("Environment validation failed. Check the console for details.");
    }
};

// Export the appropriate validation function based on environment
export const validateEnv = typeof window === 'undefined' ? validateServerEnv : validateClientEnv;

// Export the validated environment configuration
export const env = validateEnv();
