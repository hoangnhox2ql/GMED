import { Request, Response } from "express";

export class HISController {
    private readonly hisData: Record<
        string,
        {
            test_request: {
                test_request_code?: string;
                id_external_system?: string;
                doctor_infor: {
                    doctor_name: string;
                    department: string;
                    doctoral_degree?: string;
                    diagnostic: string;
                };
                patient_infor: {
                    patient_code?: string;
                    patient_name: string;
                    dob: string;
                    gender: number;
                    address: string;
                    phone?: string;
                    insurance_info: {
                        number_insurance: string;
                        start_date: string;
                        end_date: string;
                    };
                };
                priority?: number;
            };
            test_lists: string[];
        }
    >;

    constructor() {
        this.hisData = {
            HIS100000001: {
                test_request: {
                    test_request_code: "TIM456",
                    doctor_infor: {
                        doctor_name: "Bác sĩ Nguyễn Văn An",
                        department: "Khoa Tim mạch",
                        doctoral_degree: "Tiến sĩ Y khoa",
                        diagnostic: "Bệnh động mạch vành",
                    },
                    patient_infor: {
                        patient_code: "BN002",
                        patient_name: "Trần Thị Bình",
                        dob: "1975-08-23",
                        gender: 2,
                        address: "45 Nguyễn Huệ, Quận 1, TP.HCM",
                        phone: "0901234567",
                        insurance_info: {
                            number_insurance: "BHYT987654",
                            start_date: "2022-06-15",
                            end_date: "2024-06-15",
                        },
                    },
                    priority: 2,
                },
                test_lists: ["TL100000001", "TL100000003"],
            },
            HIS100000002: {
                test_request: {
                    doctor_infor: {
                        doctor_name: "Bác sĩ Phạm Minh Tuấn",
                        department: "Khoa Thận học",
                        diagnostic: "Suy thận mạn giai đoạn 3",
                    },
                    patient_infor: {
                        patient_name: "Lê Hoàng Dũng",
                        dob: "1990-03-17",
                        gender: 1,
                        address: "128 Điện Biên Phủ, Đà Nẵng",
                        insurance_info: {
                            number_insurance: "BHYT345678",
                            start_date: "2023-04-01",
                            end_date: "2025-04-01",
                        },
                    },
                },
                test_lists: ["TL100000001"],
            },
            HIS100000003: {
                test_request: {
                    doctor_infor: {
                        doctor_name: "Bác sĩ Hoàng Thị Lan",
                        department: "Khoa Nội tiết",
                        doctoral_degree: "Tiến sĩ",
                        diagnostic: "Đái tháo đường tuýp 2",
                    },
                    patient_infor: {
                        patient_code: "BN045",
                        patient_name: "Nguyễn Minh Hải",
                        dob: "1968-11-05",
                        gender: 1,
                        address: "56 Lê Lợi, Huế",
                        phone: "0912345678",
                        insurance_info: {
                            number_insurance: "BHYT567890",
                            start_date: "2022-12-01",
                            end_date: "2024-12-01",
                        },
                    },
                    priority: 1,
                },
                test_lists: ["TL100000001", "TL100000002"],
            },
            HIS100000004: {
                test_request: {
                    test_request_code: "PHOI777",
                    doctor_infor: {
                        doctor_name: "Bác sĩ Trần Bảo Nam",
                        department: "Khoa Hô hấp",
                        diagnostic: "Bệnh phổi tắc nghẽn mạn tính",
                    },
                    patient_infor: {
                        patient_name: "Vũ Thị Mai",
                        dob: "1955-04-30",
                        gender: 2,
                        address: "78 Trần Hưng Đạo, Hải Phòng",
                        insurance_info: {
                            number_insurance: "BHYT778899",
                            start_date: "2023-09-01",
                            end_date: "2025-09-01",
                        },
                    },
                    priority: 3,
                },
                test_lists: ["TL100000002"],
            },
            HIS100000005: {
                test_request: {
                    test_request_code: "TIEUHOA321",
                    doctor_infor: {
                        doctor_name: "Bác sĩ Lê Thị Hương",
                        department: "Khoa Tiêu hóa",
                        doctoral_degree: "Bác sĩ Chuyên khoa II",
                        diagnostic: "Loét dạ dày tá tràng",
                    },
                    patient_infor: {
                        patient_code: "BN089",
                        patient_name: "Đỗ Xuân Bắc",
                        dob: "1982-01-14",
                        gender: 1,
                        address: "234 Lê Duẩn, Nha Trang",
                        phone: "0933445566",
                        insurance_info: {
                            number_insurance: "BHYT112233",
                            start_date: "2023-02-15",
                            end_date: "2025-02-15",
                        },
                    },
                },
                test_lists: ["TL100000002", "TL100000004", "TL100000005"],
            },
            HIS100000006: {
                test_request: {
                    id_external_system: "EXT667788",
                    doctor_infor: {
                        doctor_name: "Bác sĩ Phạm Văn Thành",
                        department: "Khoa Chấn thương Chỉnh hình",
                        diagnostic: "Thoát vị đĩa đệm cột sống thắt lưng",
                    },
                    patient_infor: {
                        patient_code: "BN122",
                        patient_name: "Nguyễn Thị Kim Anh",
                        dob: "1995-09-21",
                        gender: 2,
                        address: "67 Phan Chu Trinh, Cần Thơ",
                        insurance_info: {
                            number_insurance: "BHYT445566",
                            start_date: "2022-08-10",
                            end_date: "2024-08-10",
                        },
                    },
                    priority: 2,
                },
                test_lists: ["TL100000005"],
            },
        };
    }

    getTestRequestByCode = (req: Request, res: Response) => {
        const { hisCode } = req.params;
        const data = this.hisData[hisCode];

        if (data) {
            res.status(200).json(data);
        } else {
            res.status(404).json({ message: "Không tìm thấy yêu cầu" });
        }
    }
}
