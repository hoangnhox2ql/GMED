import cors from "cors";
import { getEnvConfig } from "./env.config";
import ForbiddenError from "../errors/forbidden.error";

const getAllowedOrigins = (): string[] => getEnvConfig().allowedOrigins;

// Check if origin is allowed
const isOriginAllowed = (origin: string | undefined): boolean => {
    // If no origin (e.g., non-browser requests) or origin is in the list, allow
    const isAllowed = !origin || getAllowedOrigins().includes(origin);
    // console.log(`CORS check - Origin: ${origin}, Allowed: ${isAllowed}, Allowed origins:`, allowedOrigins);
    return isAllowed;
};

// CORS options
export const corsOptions: cors.CorsOptions = {
    origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
            callback(null, true);
        } else {
            callback(new ForbiddenError("CORS policy does not allow this origin"));
        }
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "PUT"], //, "OPTIONS"
    // allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
    credentials: true, // Allow credentials (e.g., cookies)
    optionsSuccessStatus: 200, // Set success status for OPTIONS preflight
};
