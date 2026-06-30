import { Request, Response } from "express";
import { PatientService } from "../services/patient.service";
import { FindQuerySchema } from "../../../validation/find-query.validation";


export class PatientController {
    private readonly patientService: PatientService;

    constructor() {
        this.patientService = new PatientService();
    }    /**
     * Lấy thông tin bệnh nhân theo mã bệnh nhân
     * @param req Request
     * @param res Response
     */
    getPatientByCode = async (req: Request, res: Response) => {
        const { patient_code } = req.params;
        const patient = await this.patientService.getPatientByCode(patient_code);

        res.status(200).json({
            data: patient,
        });
    };

    /**
     * Liệt kê danh sách bệnh nhân (có thể mở rộng sau)
     * @param req Request
     * @param res Response
     */
    listPatients = async (req: Request, res: Response) => {
        const query = FindQuerySchema.parse(req.query);
        
        // Giả định rằng patientService có một phương thức để lấy danh sách bệnh nhân
        // Phương thức này có thể được triển khai sau
        // const patients = await this.patientService.listPatients(query);
        
        res.status(200).json({
            message: "Tính năng liệt kê bệnh nhân chưa được triển khai",
            // data: patients,
        });
    };
}
