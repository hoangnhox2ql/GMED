import express from "express";
import morgan from "morgan";
import helmet from "helmet";
import cors from "cors";
import bodyParser from "body-parser";
import cookieParser from "cookie-parser";
import ExpressMongoSanitize from "express-mongo-sanitize";

import { corsOptions } from "./cors-options";
import { cspOptions } from "./csp.config";
import { accessLogger } from "./logger";
import { getEnvConfig, isProductionEnv } from "./env.config";
import { requestIdMiddleware } from "../middleware/request-id.middleware";
import { globalRateLimiter } from "../middleware/rate-limit.middleware";

const isDev = !isProductionEnv();

const captureRawBody = (
    req: express.Request,
    _res: express.Response,
    buf: Buffer
) => {
    if (buf.length > 0) {
        req.rawBody = Buffer.from(buf);
    }
};

export const configureMiddleware = (app: express.Express) => {
    const envConfig = getEnvConfig();
    if (envConfig.trustProxy !== false) {
        app.set("trust proxy", envConfig.trustProxy);
    }

    app.use(requestIdMiddleware);

    // Logging - Log requests
    app.use(accessLogger);

    // Security middlewares
    app.use(ExpressMongoSanitize());
    if (isDev) {
        app.use(morgan("dev"));
    }
    app.use(helmet({ contentSecurityPolicy: false }));
    //Tính năng đã được tích hợp sẵn.
    // app.use(helmet.crossOriginResourcePolicy({ policy: "cross-origin" }));
    // Tính năng đã được tích hợp sẵn trong helmet từ version 4
    // app.use(helmet.xssFilter());
    app.use(helmet.contentSecurityPolicy(cspOptions));

    // CORS
    app.use(cors(corsOptions));

    app.use(globalRateLimiter);

    // Parsing and cookies middlewares
    const bodyLimit = envConfig.bodyLimit;
    app.use(express.json({ limit: bodyLimit, verify: captureRawBody }));
    app.use(
        bodyParser.urlencoded({
            extended: true,
            limit: bodyLimit,
            verify: captureRawBody,
        })
    );
    app.use(cookieParser());
};
