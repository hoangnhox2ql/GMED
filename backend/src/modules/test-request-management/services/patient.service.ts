import { PatientRepository } from '../repositories/patient.repository';
import NotFoundError from '../../../errors/not-found.error';
import { IPatient } from '../interfaces/patient.interface';

export class PatientService {
    private readonly patientRepository: PatientRepository;

    constructor() {
        this.patientRepository = new PatientRepository();
    }

    /**
     * Lấy thông tin bệnh nhân theo mã bệnh nhân
     * @param patientCode Mã bệnh nhân
     * @returns Thông tin bệnh nhân
     */
    async getPatientByCode(patientCode: string): Promise<IPatient> {
        const patient = await this.patientRepository.findPatientByCode(patientCode);
        
        if (!patient) {
            throw new NotFoundError('Không tìm thấy bệnh nhân');
        }
        
        return patient;
    }
}
