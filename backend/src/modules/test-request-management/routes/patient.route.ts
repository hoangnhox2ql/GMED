import { Router } from "express";
import { PatientController } from "../controllers/patient.controller";
import authMiddleware from "../../../middleware/auth.middleware";
import accessHistoryMiddleware from "../../../middleware/access_log.middleware";
import { permissionMiddleware } from "../../../middleware/permission.middleware";
import { Permissions } from "../../../enums/permissions.enum";
import asyncHandler from "express-async-handler";

class PatientRouter {
    private readonly patientController: PatientController;
    public router: Router;

    constructor() {
        this.patientController = new PatientController();
        this.router = Router();
        this.initRoutes();
    }    private initRoutes() {
        // Route để lấy thông tin bệnh nhân theo mã bệnh nhân
        this.router.get(
            "/code/:patient_code",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.GET_PATIENT]),
            ],
            asyncHandler(this.patientController.getPatientByCode)
        );

        // Route để lấy danh sách bệnh nhân (có thể mở rộng sau)
        this.router.get(
            "/",
            [
                authMiddleware,
                accessHistoryMiddleware,
                permissionMiddleware([Permissions.LIST_ALL_PATIENTS]),
            ],
            asyncHandler(this.patientController.listPatients)
        );
    }
}

const patientRouter = new PatientRouter().router;
export default patientRouter;
