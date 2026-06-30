import { IPatient } from "../interfaces/patient.interface";
import { PatientModel } from "../models/patient.model";
import { BaseRepository } from "../../../repositories/base.repository";

export class PatientRepository extends BaseRepository<IPatient> {
    constructor() {
        super(PatientModel);
    }
    
    findPatientByCode(patient_code: string) {
        return PatientModel.findOne({ patient_code });
    }

    findPatientByExternalCode(external_patient_code: string) {
        return PatientModel.findOne({ external_patient_code });
    }
}
