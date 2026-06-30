user =
{
    "_id": ObjectId(),
    "user_name": "string",  // Unique
    "password": "hashed string",
    "status": true,
    "detail_user": {
        "user_code": "string",
        "name": "string",
        "avatar": "string",
        "birth_day": "YYYY-MM-DD",
        "address": "string",
        "gender": "string"
    },
    "refresh_token": "string",
    "roles": [ObjectId()],
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}

roles =
{
    "_id": ObjectId(),
    "name": "string",
    "description": "string",
    "grant_all": boolean,
    "status": boolean,
    "permission_array": [ObjectId()],
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
permissions = {
    "_id": ObjectId(),
    "permission_name": "string",
    "description": "string",
    "status": boolean,
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
activity_logs = {
    "_id": ObjectId(),
    "user_name": "string",
    "http_method": "string",
    "function_name": "string",
    "api": "string",
    "ip_address": "string",
    "device_name": "string",
    "device_model": "string",
    "device_type": "string",
    "os_name": "string",
    "os_ver": "string",
    "os_type": "string",
    "browser_name": "string",
    "browser_ver": "string",
    "browser_type": "string",
    "miscellany": {
        "status": "string",
        "request_body": "string",
        "message": "string"
    }
}
test_request = {
    "_id": ObjectId(),
    "external_system_code": "string",  // Unique
    "test_request_code": "string",  // Unique
    "request_date": ISODate(),
    "priority": "int",
    "status": "string",
    "notes": "string",
    "doctor_info": {
        "doctor_name": "string",
        "doctoral_degree": "string",
        "department": "string",
        "diagnosis": "string"
    },
    "test_request_test_list_array": [ObjectId()],
    "medical_record_code": ObjectId(),
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
test_request_test_list = {
    "_id": ObjectId(),
    "test_request_test_list_code": "string",  // Unique
    "test_list_name": "string",  // Unique
    "status": "string",
    "test_request_code": ObjectId(),
    "test_list_code": ObjectId(),
    "sample_code": "string"
}
test_list = {
    "_id": ObjectId(),
    "test_list_code": "string",  // Unique
    "test_list_name": "string",
    "description": "string",
    "status": boolean,
    "test_list_parent_code": ObjectId(),
    "sample_type_id": ObjectId(),
    "test_index_array": [
        {
            "test_index_code": ObjectId(),
            "display_order": int
        }
    ],
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
test_index = {
    "_id": ObjectId(),
    "test_index_code": "string",  // Unique
    "index_name": "string",
    "alias": "string",
    "unit": "string",
    "limit": int,
    "value_type": "string",
    "normal_values": {
        "man": "string",
        "woman": "string",
        "baby": "string"
    },
    "test_list_code_array": [ObjectId()],
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
sample_type = {
    "_id": ObjectId(),
    "sample_type_code": "string",  // Unique
    "type_name": "string",
    "storage_condition": "string",
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
sample = {
    "_id": ObjectId(),
    "sample_code": "string",  // Unique
    "sample_date": ISODate(),
    "storage_condition": "string",
    "sample_type_id": ObjectId(),
    "rack_code": ObjectId(),
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
test_results = {
    "_id": ObjectId(),
    "test_result_code": "string",  // Unique
    "status": "string",
    "raw_value": {},
    "adjusted_value": {},
    "last_value": {},
    "ordinal_number": int,
    "test_request_test_list_array": [ObjectId()],
    "device_code": ObjectId(),
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
keys = {
    "_id": ObjectId(),
    "key_value": "string",  // UUID dạng xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
    "status": "string",  // unused, use, expired
    "exp": int,  // Số ngày sử dụng khóa, mặc định 60 ngày
    "assigned_workstation": ObjectId(),  // Tham chiếu đến máy trạm sử dụng khóa
    "used_at": ISODate(),
    "end_at": ISODate(),
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
workstations = {
    "_id": ObjectId(),
    "name": "string",
    "workstation_link": "string",
    "status": "string",  // Pending, Active, Deactive
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
device = {
    "_id": ObjectId(),
    "device_code": "string",  // Unique
    "device_protocol": "string",
    "device_name": "string",
    "device_type": "string",
    "supplier": "string",
    "ip_device": "string",
    "status": boolean,
    "technical_link": {
        "tcp_client": { "ip_address": "string", "port": "string" },
        "tcp_server": { "ip_address": "string", "port": "string" },
        "serial": { "port": "string", "baud_rate": "string", "parity": "string", "data_bits": "string", "stop_bits": "string" }
    },
    "_id_workstation": ObjectId(),
    "sample_type_id": ObjectId(),
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
device_test_index = {
    "_id": ObjectId(),
    "device_test_index": "string",
    "device_unit": "string",
    "convert_to": int,
    "status": "string",  // Active, Deactive
    "test_index_code": ObjectId(),  // Tham chiếu đến test_index
    "device_code": ObjectId(),  // Tham chiếu đến device
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
patients = {
    "_id": ObjectId(),
    "patient_code": "string",  // Mã bệnh nhân duy nhất
    "patient_name": "string",
    "dob": ISODate(),
    "gender": "string",  // Male, Female, Other
    "address": "string",
    "phone": "int64",
    "insurance_info": {
        "number_insurance": "string",
        "start_at": ISODate(),
        "due_to": ISODate()
    },
    "medical_record_code": ObjectId(),  // Tham chiếu đến medical_records
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
rack = {
    "_id": ObjectId(),
    "rack_code": "string",  // Mã định danh giá đỡ
    "first_position": "string",  // Vị trí đầu tiên trên giá đỡ
    "last_position": "string",  // Vị trí cuối cùng trên giá đỡ
    "position_total": int64,  // Tổng số vị trí trên giá đỡ
    "position_used": int64,  // Số vị trí đã được sử dụng
    "device_code": ObjectId(),  // Tham chiếu đến thiết bị chứa giá đỡ
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
medical_record = {
    "_id": ObjectId(),
    "medical_record_code": "string",  // Mã hồ sơ y tế duy nhất
    "diagnosis": "string",  // Chẩn đoán sơ bộ hoặc tình trạng sức khỏe
    "allergies": "string",  // Thông tin về các dị ứng của bệnh nhân (nếu có)
    "patient_code": ObjectId(),  // Tham chiếu đến bệnh nhân
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}
appointments = {
    "_id": ObjectId(),
    "doctor_infor": {
        "doctoral_degree": "string",  // Học vị của bác sĩ
        "name": "string",  // Họ tên bác sĩ
        "department": "string"  // Khoa làm việc của bác sĩ
    },
    "appointment_date": ISODate(),  // Ngày diễn ra cuộc hẹn
    "appointment_time": ISODate(),  // Thời gian diễn ra cuộc hẹn
    "status": "string",  // Trạng thái của cuộc hẹn
    "test_request_code": ObjectId(),  // Tham chiếu đến chỉ định xét nghiệm
    "medical_record_code": ObjectId(),  // Tham chiếu đến hồ sơ y tế
    "created_at": ISODate(),
    "updated_at": ISODate(),
    "created_by": ObjectId(),
    "updated_by": ObjectId()
}