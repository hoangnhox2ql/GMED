import { connectToDB } from "../config/mongoose";
import { PatientModel } from "../modules/test-request-management/models/patient.model";
import { MedicalRecordModel } from "../modules/test-request-management/models/medical-record.model";

const test = async () => {
    await connectToDB();

    // Step 1: Create a Patient
    const patient = await PatientModel.create({
        patient_code: "P001",
        patient_name: "John Doe",
        dob: new Date("1990-01-01"),
        gender: "Male",
        address: "123 Main St",
        phone: "1234567890",
        medical_record_code: "MR001",
        insurance_info: {
            number_insurance: "INS123",
            start_date: new Date("2024-01-01"),
            end_date: new Date("2024-12-31"),
        },
        });
    
    // Step 2: Create a Medical Record linked to the Patient
    const medicalRecord = await MedicalRecordModel.create({
        medical_record_code: "MR001",
        diagnosis: "Flu",
        allergies: "None",
        patient_code: "P001",
    });

    // Step 3: Query and check relationships
    const fetchedMedicalRecord = await MedicalRecordModel.findOne({
        medical_record_code: "MR001",
    }).populate("patient");
  
    const fetchedPatient = await PatientModel.findOne({
        patient_code: "P001",
    }).populate("medical_record");

    console.log(fetchedMedicalRecord);

    console.log(fetchedPatient);
}

test()