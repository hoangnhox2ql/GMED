import { NextFunction, Request, Response } from "express";

import UAParser from "ua-parser-js";

import { IAccessHistory } from "../modules/system-management/interfaces/access-history.interface";

import { AccessHistoryService } from "../modules/system-management/services/access-history.service";

import { isProductionEnv } from "../config/env.config";
import { logger } from "../config/logger";
import {
    buildAccessHistoryRouteTemplate,
    sanitizeAccessHistoryApi,
    sanitizeRequestBodyForAccessLog,
    summarizeAccessHistoryQueryFields,
    truncateForAccessLog,
} from "../modules/system-management/utils/access-history-redaction.util";

export { sanitizeRequestBodyForAccessLog };

const resolveAccessActor = (req: Request) => {
    if (req.userData?.username) {
        return {
            type: "user",
            id: req.userData.userId,
            display: req.userData.username,
        };
    }

    if (req.keyData?._id) {
        const display =
            req.keyData.key_prefix && req.keyData.key_suffix
                ? `key:${req.keyData.key_prefix}...${req.keyData.key_suffix}`
                : `key:${req.keyData._id}`;

        return {
            type: "key",
            id: req.keyData._id,
            display,
        };
    }

    if (req.hisData?.client_id) {
        return {
            type: "his",
            id: req.hisData.client_id,
            display: req.hisData.client_id,
        };
    }

    return {
        type: "anonymous",
        id: undefined,
        display: "Unknown",
    };
};

class AccessHistoryMiddleware {
    private readonly accessHistoryService: AccessHistoryService;

    constructor() {
        this.accessHistoryService = new AccessHistoryService();
    }

    public handle = async (req: Request, res: Response, next: NextFunction) => {
        const userAgent = req.headers["user-agent"] || "";
        const parser = new UAParser(userAgent);
        const result = parser.getResult();

        const osType = (() => {
            const osName = result.os.name?.toLowerCase();
            if (!osName) return "Unknown";
            if (
                osName.includes("windows") ||
                osName.includes("mac os") ||
                osName.includes("linux")
            ) {
                return "Desktop";
            }
            if (osName.includes("android") || osName.includes("ios")) {
                return "Mobile";
            }
            return "Other";
        })();

        const queryFields = summarizeAccessHistoryQueryFields(req.query);

        const accessData: Partial<IAccessHistory> = {
            http_method: req.method,
            ip_address: req.ip,
            device_name: result.device.vendor,
            device_model: result.device.model,
            device_type: result.device.type,
            os_name: result.os.name,
            os_ver: result.os.version,
            os_type: osType,
            browser_name: result.browser.name,
            browser_ver: result.browser.version,
            browser_type: result.engine.name,
            miscellany: {
                status: 200,
                message: "",
                request_id: req.requestId,
                ...(queryFields ? { query_fields: queryFields } : {}),
            },
        };

        // Đo thời gian bắt đầu
        const startHrTime = process.hrtime();

        // Lưu lại phương thức json gốc
        const resJson = res.json;
        let responseBody: any;

        res.json = function (body: any) {
            responseBody = body;
            return resJson.call(this, body);
        };

        // Tạo AccessHistory sau khi response gửi đi
        res.on("finish", async () => {
            const routeTemplate = buildAccessHistoryRouteTemplate(req);
            const sanitizedApi = sanitizeAccessHistoryApi(routeTemplate);
            const actor = resolveAccessActor(req);

            accessData.username = actor.display;
            accessData.actor_type = actor.type;
            accessData.actor_id = actor.id;
            accessData.actor_display = actor.display;
            accessData.api = sanitizedApi;
            accessData.route_template = routeTemplate;
            accessData.function_name =
                req.functionName || routeTemplate || sanitizedApi || "";
            accessData.miscellany!.status = res.statusCode;
            accessData.miscellany!.message = responseBody?.message || "";
            accessData.miscellany!.request_body = truncateForAccessLog(
                sanitizeRequestBodyForAccessLog(req)
            );
            // Đo thời gian xử lý
            const diff = process.hrtime(startHrTime);
            const responseTimeMs = diff[0] * 1e3 + diff[1] / 1e6;
            if (!isProductionEnv()) {
                logger.debug(`[ACCESS] ${req.method} ${sanitizedApi} - ${res.statusCode} - ${responseTimeMs.toFixed(2)} ms`, {
                    requestId: req.requestId,
                });
            }
            this.accessHistoryService
                .createAccessHistory(accessData)
                .catch((error) => {
                    logger.error("Failed to write access history", error);
                });
        });

        next();
    };
}

export default new AccessHistoryMiddleware().handle;
