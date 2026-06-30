import { Router, Request, Response } from "express";
import mongoose from "mongoose";

import { TestRequestPriority } from "../enums/test-request.enum";

import accessHistoryMiddleware from "../middleware/access_log.middleware";

import authRouter from "./auth.route";
import HISRouter from "./his.route";

import accessHistoryRouter from "../modules/system-management/routes/access-history.route";
import systemConfigRouter from "../modules/system-management/routes/system-config.route";
import roleRouter from "../modules/system-management/routes/role.route";
import permissionRouter from "../modules/system-management/routes/permission.route";
import userRouter from "../modules/system-management/routes/user.route";
import patientRouter from "../modules/test-request-management/routes/patient.route";
import fileDownloadRouter from "./file-download.route";

import consoleRouter from "../modules/console/routes/console.route";
import keyRouter from "../modules/device-management/routes/key.route";
import workstationRouter from "../modules/device-management/routes/workstation.route";
import deviceRouter from "../modules/device-management/routes/device.route";

import sampleRouter from "../modules/sample-management/routes/sample.route";
import sampleTypeRouter from "../modules/sample-management/routes/sample-type.route";

import testCatalogueRouter from "../modules/category-management/routes/test-catalogue.route";
import testListRouter from "../modules/category-management/routes/test-list.route";

import testIndexRouter from "../modules/test-index/routes/test-index.route";

import testRequestRouter from "../modules/test-request-management/routes/test-request.route";
import testResultRouter from "../modules/test-request-management/routes/test-result.route";

const rootRouter: Router = Router();

// Root route
rootRouter.get(
    "/",
    [accessHistoryMiddleware],
    (req: Request, res: Response) => {
        res.json({
            message: "Hello World! This is the root route of the application.",
            priorities: Object.values(TestRequestPriority),
        });
    }
);

// Health check endpoint (liveness) - không yêu cầu xác thực
rootRouter.get(
    "/health",
    (req: Request, res: Response) => {
        res.status(200).json({
            status: "ok",
            message: "Server is running",
            timestamp: new Date().toISOString()
        });
    }
);

// Readiness probe - verifies database connectivity (200 ready / 503 not ready)
rootRouter.get(
    "/health/ready",
    async (_req: Request, res: Response) => {
        try {
            if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
                await mongoose.connection.db.admin().ping();
                res.status(200).json({ status: "ready", db: "connected" });
                return;
            }
            res.status(503).json({ status: "not_ready", db: "disconnected" });
        } catch {
            res.status(503).json({ status: "not_ready", db: "ping_failed" });
        }
    }
);

// Protected routes (require authentication)

rootRouter.use("/access-history", accessHistoryRouter);
rootRouter.use("/auth", authRouter);
// rootRouter.use("/device-test-indices", deviceTestIndexRouter);
rootRouter.use("/config", systemConfigRouter);
rootRouter.use("/devices", deviceRouter);
rootRouter.use("/downloads", fileDownloadRouter); // File download routes
rootRouter.use("/his", HISRouter); // HIS routes
rootRouter.use("/keys", keyRouter);
rootRouter.use("/permissions", permissionRouter);
rootRouter.use("/roles", roleRouter);
rootRouter.use("/samples", sampleRouter);
rootRouter.use("/sample-types", sampleTypeRouter);
rootRouter.use("/test-catalogues", testCatalogueRouter);
rootRouter.use("/test-indices", testIndexRouter);
rootRouter.use("/test-lists", testListRouter);
rootRouter.use("/test-requests", testRequestRouter);
rootRouter.use("/test-results", testResultRouter);
rootRouter.use("/users", userRouter);
rootRouter.use("/workstations", workstationRouter);
rootRouter.use("/patients", patientRouter);

// Routes requiring key-based authentication
rootRouter.use("/console", consoleRouter);

export default rootRouter;
