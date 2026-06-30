import { Router } from "express";
import asyncHandler from "express-async-handler";
import accessHistoryMiddleware from "../middleware/access_log.middleware";
import { HISController } from "../controllers/his.controller";
import hisAuthMiddleware, {
    requireHisMockEnabled,
} from "../modules/test-request-management/middleware/his-auth.middleware";

class HISRouter {
    private readonly hisController: HISController;
    public router: Router;

    constructor() {
        this.hisController = new HISController();
        this.router = Router();
        this.initRoutes();
    }

    private initRoutes() {
        this.router.get(
            "/:hisCode",
            [requireHisMockEnabled, accessHistoryMiddleware, hisAuthMiddleware],
            asyncHandler(this.hisController.getTestRequestByCode)
        );
    }
}

export default new HISRouter().router;
