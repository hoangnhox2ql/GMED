import { connectToDB } from "../config/mongoose";
import readline from "readline";
import { randomUUID } from "crypto";
import { Types } from "mongoose";
import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import bcrypt from "bcryptjs";

// Import repositories
import { PermissionRepository } from "../modules/system-management/repositories/permission.repository";
import { RoleRepository } from "../modules/system-management/repositories/role.repository";
import { SampleTypeRepository } from "../modules/sample-management/repositories/sample-type.repository";
import { TestIndexRepository } from "../modules/test-index/repositories/test-index.repository";
import { TestListRepository } from "../modules/category-management/repositories/test-list.repository";
import { UserRepository } from "../modules/system-management/repositories/user.repository";
import { TestCatalogueRepository } from "../modules/category-management/repositories/test-catalogue.repository";

// Import models
import { KeyModel } from "../modules/device-management/models/key.model";
import { WorkstationModel } from "../modules/device-management/models/workstation.model";
import { DeviceModel } from "../modules/device-management/models/device.model";
import { SampleModel } from "../modules/sample-management/models/sample.model";
import { TestRequestModel } from "../modules/test-request-management/models/test-request.model";
import { TestResultModel } from "../modules/test-request-management/models/test-result.model";
import { PatientModel } from "../modules/test-request-management/models/patient.model";

// Import enums
import { Permissions } from "../enums/permissions.enum";
import { KeyStatus } from "../modules/device-management/enums/key.enum";
import { WorkstationStatus } from "../modules/device-management/enums/workstation.enum";
import { Gender } from "../enums/gender.enum";
import { TestRequestStatus } from "../enums/test-request.enum";
import { TestRequestTestListStatus } from "../enums/test-request-test-list.enum";
import { TestRequestPriority } from "../enums/test-request.enum";
import { TestResultStatus } from "../enums/test-result.enum";

// Import interfaces
import { IPatientInfor } from "../modules/test-request-management/interfaces/test-request.interface";
import { IDoctorInfor } from "../modules/test-request-management/interfaces/appointment.interface";
import { IKey } from "../modules/device-management/interfaces/key.interface";
import { IWorkstation } from "../modules/device-management/interfaces/workstation.interface";
import { IDevice, ITechnicalLink } from "../modules/device-management/interfaces/device.interface";
import { IDeviceTestIndex } from "../modules/device-management/interfaces/device-test-index.interface";
import { ISample } from "../modules/sample-management/interfaces/sample.interface";
import { ITestResult, IResult } from "../modules/test-request-management/interfaces/test-result.interface";
import { ITestList } from "../modules/category-management/interfaces/test-list.interface";
import { ITestListDoc } from "../modules/test-request-management/interfaces/test-request.interface";

// Các icon hiển thị trên console
const ICONS = {
    success: "✅",
    info: "ℹ️",
    error: "❌",
    question: "❓",
};

// Các repository
const testIndexRepository = new TestIndexRepository();
const sampleTypeRepository = new SampleTypeRepository();
const testCatalogueRepository = new TestCatalogueRepository();
const testListRepository = new TestListRepository();
const permissionRepository = new PermissionRepository();
const roleRepository = new RoleRepository();
const userRepository = new UserRepository();

// Hàm hỏi Yes/No
const askQuestion = (question: string): Promise<boolean> => {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });

    return new Promise((resolve) => {
        rl.question(`${ICONS.question} ${question} (y/n): `, (answer) => {
            rl.close();
            resolve(answer.toLowerCase() === "y");
        });
    });
};

// Hàm đọc dữ liệu từ file CSV
const readCSV = <T>(filePath: string): T[] => {
    try {
        const fileContent = fs.readFileSync(filePath, 'utf8');
        return parse(fileContent, {
            columns: true,
            skip_empty_lines: true,
            trim: true,
        }) as T[];
    } catch (error: any) {
        console.error(`${ICONS.error} Error reading CSV file: ${error.message}`);
        return [];
    }
};

// Hàm check xem thư mục data có tồn tại không, nếu không thì tạo
const checkDataDirectory = () => {
    const dirPath = path.join(__dirname, 'data');
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath);
        console.log(`${ICONS.info} Created data directory at ${dirPath}`);
    }
    return dirPath;
};

// Thêm các Permission
const addPermissions = async () => {
    const add = await askQuestion("Do you want to add Permissions?");
    if (!add) {
        console.log(`${ICONS.info} Skipped adding Permissions.`);
        return;
    }

    const permissions = Object.values(Permissions).map((permission) => ({
        name: permission,
        description: `Description for ${permission}`,
    }));

    for (const permission of permissions) {
        try {
            await permissionRepository.create(permission);
        } catch (err) {
            console.log(
                `${ICONS.info} Permission '${permission.name}' already exists.`
            );
        }
    }
    console.log(`${ICONS.success} Permissions added or verified successfully.`);
};

// Tạo các Role
const addRoles = async () => {
    const add = await askQuestion("Do you want to add Roles?");
    if (!add) {
        console.log(`${ICONS.info} Skipped adding Roles.`);
        return;
    }

    const allPermissions = await permissionRepository.findAll();
    const permissionsMap = Object.fromEntries(
        allPermissions.map((perm) => [perm.name, perm])
    );

    const roles = [
        {
            name: "Admin",
            permissions: [],
            description: "Admin có tất cả các quyền trong hệ thống.",
            grant_all: true,
        },
        {
            name: "KTV thiết bị",
            permissions: [
                // Các quyền quản lý thiết bị
                permissionsMap[Permissions.LIST_ALL_DEVICES]._id,
                permissionsMap[Permissions.GET_DEVICE]._id,
                permissionsMap[Permissions.TEST_DEVICE_CONNECTION]._id,
                permissionsMap[Permissions.ADD_DEVICE]._id,
                permissionsMap[Permissions.EDIT_DEVICE]._id,
                permissionsMap[Permissions.CONNECT_DEVICE]._id,
                permissionsMap[Permissions.DISCONNECT_DEVICE]._id,
                permissionsMap[Permissions.DELETE_DEVICE]._id,
                permissionsMap[Permissions.LIST_ALL_DEVICE_TEST_INDICES]._id,
                permissionsMap[Permissions.GET_DEVICE_TEST_INDEX]._id,
                permissionsMap[Permissions.ADD_DEVICE_TEST_INDEX]._id,
                permissionsMap[Permissions.EDIT_DEVICE_TEST_INDEX]._id,
                permissionsMap[Permissions.DELETE_DEVICE_TEST_INDEX]._id,
                // Các quyền xem loại mẫu
                permissionsMap[Permissions.LIST_ALL_SAMPLE_TYPES]._id,
                permissionsMap[Permissions.GET_SAMPLE_TYPE]._id,
                // Các quyền quản lý workstation
                permissionsMap[Permissions.LIST_ALL_WORKSTATIONS]._id,
                permissionsMap[Permissions.GET_WORKSTATION]._id,
                permissionsMap[Permissions.ADD_WORKSTATION]._id,
                permissionsMap[Permissions.EDIT_WORKSTATION]._id,
                permissionsMap[Permissions.DELETE_WORKSTATION]._id,
                // Các quyền quản lý khóa
                permissionsMap[Permissions.LIST_ALL_KEYS]._id,
                permissionsMap[Permissions.GET_KEY]._id,
                permissionsMap[Permissions.ADD_KEY]._id,
                permissionsMap[Permissions.EXTEND_KEY]._id,
                // Các quyền quản lý chỉ số
                permissionsMap[Permissions.LIST_ALL_TEST_INDICES]._id,
                permissionsMap[Permissions.GET_TEST_INDEX]._id,
            ],
            description:
                "KTV thiết bị có quyền quản lý khóa, workstation và thiết bị.",
            grant_all: false,
        },
        {
            name: "KTV phòng xét nghiệm",
            permissions: [
                // Các quyền quản lý chỉ định xét nghiệm
                permissionsMap[Permissions.LIST_ALL_TEST_REQUESTS]._id,
                permissionsMap[Permissions.GET_TEST_REQUEST]._id,
                permissionsMap[Permissions.ADD_TEST_REQUEST]._id,
                permissionsMap[Permissions.EDIT_TEST_REQUEST]._id,
                // Các quyền quản lý bệnh nhân
                permissionsMap[Permissions.LIST_ALL_PATIENTS]._id,
                permissionsMap[Permissions.GET_PATIENT]._id,
                // Các quyền quản lý thiết bị
                permissionsMap[Permissions.LIST_ALL_DEVICES]._id,
                permissionsMap[Permissions.GET_DEVICE]._id,
                permissionsMap[Permissions.LIST_ALL_DEVICE_TEST_INDICES]._id,
                permissionsMap[Permissions.GET_DEVICE_TEST_INDEX]._id,
                // Các quyền quản lý loại mẫu
                permissionsMap[Permissions.LIST_ALL_SAMPLE_TYPES]._id,
                permissionsMap[Permissions.GET_SAMPLE_TYPE]._id,
                // Các quyền quản lý danh mục xét nghiệm
                permissionsMap[Permissions.LIST_ALL_TEST_LISTS]._id,
                permissionsMap[Permissions.GET_TEST_LIST]._id,
                // Các quyền quản lý mẫu
                permissionsMap[Permissions.EDIT_SAMPLE]._id,
                // Các quyền quản lý kết quả xét nghiệm
                permissionsMap[Permissions.LIST_ALL_TEST_RESULTS]._id,
                permissionsMap[Permissions.GET_TEST_RESULT]._id,
                permissionsMap[Permissions.ADD_TEST_RESULT]._id,
                permissionsMap[Permissions.EDIT_TEST_RESULT]._id,
            ],
            description:
                "KTV phòng xét nghiệm có quyền quản lý chỉ định xét nghiệm.",
            grant_all: false,
        },
        {
            name: "Bác sĩ CKXN",
            permissions: [
                // Các quyền quản lý chỉ định xét nghiệm
                permissionsMap[Permissions.LIST_ALL_TEST_REQUESTS]._id,
                permissionsMap[Permissions.GET_TEST_REQUEST]._id,
                permissionsMap[Permissions.ADD_TEST_REQUEST]._id,
                permissionsMap[Permissions.LIST_ALL_TEST_LISTS]._id,
                permissionsMap[Permissions.GET_TEST_LIST]._id,
            ],
            description: "Đây là role KTV xét nghiệm",
            grant_all: false,
        },
    ];

    for (const role of roles) {
        try {
            await roleRepository.create(role);
        } catch (err) {
            console.log(`${ICONS.info} Role '${role.name}' already exists.`);
        }
    }
    console.log(`${ICONS.success} Roles added successfully.`);
};

// Tạo các User
const addUsers = async () => {
    const add = await askQuestion("Do you want to add Users?");
    if (!add) {
        console.log(`${ICONS.info} Skipped adding Users.`);
        return;
    }

    const roles = await roleRepository.findAll();
    const roleMap = Object.fromEntries(roles.map((role) => [role.name, role]));

    const users = [
        {
            username: "admin",
            password: "123456",
            roles: [roleMap["Admin"]._id],
            detail_user: {
                user_code: "ADMIN001",
                name: "Admin User",
                dob: new Date("1980-01-01"),
                address: "Admin Address",
                gender: 1,
            },
        },
        {
            username: "doctor",
            password: "123456",
            roles: [roleMap["Bác sĩ CKXN"]._id],
            detail_user: {
                user_code: "DOCTOR001",
                name: "Doctor User",
                dob: new Date("1985-02-02"),
                address: "Doctor Address",
                gender: 2,
            },
        },
        {
            username: "ktv_device",
            password: "123456",
            roles: [roleMap["KTV thiết bị"]._id],
            detail_user: {
                user_code: "SAMPLE001",
                name: "Sample Technician",
                dob: new Date("1990-03-03"),
                address: "Technician Address",
                gender: 1,
            },
        },
        {
            username: "ktv_test",
            password: "123456",
            roles: [roleMap["KTV phòng xét nghiệm"]._id],
            detail_user: {
                user_code: "TEST001",
                name: "Testing Technician",
                dob: new Date("1995-04-04"),
                address: "Testing Address",
                gender: 3,
            },
        },
    ];

    for (const user of users) {
        try {
            const existingUser = await userRepository.findUserByUsername(
                user.username
            );
            if (existingUser) {
                console.log(
                    `${ICONS.info} User '${user.username}' already exists.`
                );
                continue;
            }

            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(user.password, salt);
            user.password = hashedPassword;

            await userRepository.create(user);
            console.log(
                `${ICONS.success} User '${user.username}' added successfully.`
            );
        } catch (err: any) {
            console.error(
                `${ICONS.error} Error adding user '${user.username}':`,
                err.message
            );
        }
    }
};

// Tạo các loại mẫu (Sample Types) từ CSV
const addSampleTypesFromCSV = async () => {
    const add = await askQuestion("Do you want to add Sample Types from CSV?");
    if (!add) {
        console.log(`${ICONS.info} Skipped adding Sample Types.`);
        return;
    }

    // Get admin user ID for created_by and updated_by fields
    const adminUser = await userRepository.findUserByUsername("admin");
    if (!adminUser) {
        console.log(`${ICONS.error} Admin user not found. Please create users first.`);
        return;
    }

    // Read sample types from CSV file
    const csvFilePath = path.join(__dirname, 'data', 'sample_types.csv');
    console.log(`${ICONS.info} Reading sample types from ${csvFilePath}`);
    
    const csvData = readCSV<{
        sample_type_code: string;
        type_name: string;
        storage_conditions: string;
    }>(csvFilePath);
    
    if (csvData.length === 0) {
        console.log(`${ICONS.error} No sample types found in CSV file.`);
        return;
    }
    
    console.log(`${ICONS.info} Found ${csvData.length} sample types in CSV file.`);
    
    const sampleTypes = csvData.map(item => ({
        sample_type_code: item.sample_type_code,
        type_name: item.type_name,
        storage_conditions: item.storage_conditions,
        created_by: adminUser._id
    }));

    let createdCount = 0;
    for (const sampleType of sampleTypes) {
        try {
            const existingSampleType = await sampleTypeRepository.findSampleTypeByCode(
                sampleType.sample_type_code
            );
            
            if (!existingSampleType) {
                await sampleTypeRepository.create(sampleType);
                createdCount++;
                console.log(`${ICONS.success} Sample Type '${sampleType.type_name}' added successfully.`);
            } else {
                console.log(`${ICONS.info} Sample Type with code ${sampleType.sample_type_code} already exists.`);
            }
        } catch (err: any) {
            console.error(`${ICONS.error} Error creating sample type:`, err.message);
        }
    }
    
    console.log(`${ICONS.success} ${createdCount} new sample types added successfully.`);
};

// Tạo các chỉ số xét nghiệm (Test Indices) từ CSV
const addTestIndicesFromCSV = async () => {
    const add = await askQuestion("Do you want to add Test Indices from CSV?");
    if (!add) {
        console.log(`${ICONS.info} Skipped adding Test Indices.`);
        return;
    }

    // Get admin user ID for created_by and updated_by fields
    const adminUser = await userRepository.findUserByUsername("admin");
    if (!adminUser) {
        console.log(`${ICONS.error} Admin user not found. Please create users first.`);
        return;
    }

    // Read test indices from CSV file
    const csvFilePath = path.join(__dirname, 'data', 'test_indices.csv');
    console.log(`${ICONS.info} Reading test indices from ${csvFilePath}`);
    
    const csvData = readCSV<{
        test_index_code: string;
        index_name: string;
        alias: string;
    }>(csvFilePath);
    
    if (csvData.length === 0) {
        console.log(`${ICONS.error} No test indices found in CSV file.`);
        return;
    }
    
    console.log(`${ICONS.info} Found ${csvData.length} test indices in CSV file.`);
    
    let createdCount = 0;
    for (const item of csvData) {
        try {
            const testIndex = {
                test_index_code: item.test_index_code,
                index_name: item.index_name,
                alias: item.alias || '',
                created_by: adminUser._id
            };

            const existingTestIndex = await testIndexRepository.findTestIndexByCode(testIndex.test_index_code);
            
            if (!existingTestIndex) {
                await testIndexRepository.create(testIndex);
                createdCount++;
                console.log(`${ICONS.success} Test Index '${testIndex.index_name}' added successfully.`);
            } else {
                console.log(`${ICONS.info} Test Index with code ${testIndex.test_index_code} already exists.`);
            }
        } catch (err: any) {
            console.error(`${ICONS.error} Error creating test index:`, err.message);
        }
    }
    
    console.log(`${ICONS.success} ${createdCount} new test indices added successfully.`);
};

// Tạo các dịch vụ xét nghiệm (Test Lists) từ CSV
// Mỗi dịch vụ XN chỉ được 1 loại hẹn (luật XOR ở CreateTestListSchema):
// hẹn gần = số giờ (trả nhanh trong ngày), hẹn xa = số ngày (trả sau nhiều ngày).
const APPOINTMENT_BY_NAME: Record<string, { near_appointment_hours?: number; far_appointment_days?: number }> = {
    "Đông Máu": { near_appointment_hours: 2 },
    "Elecsys": { near_appointment_hours: 4 },
    "Erba": { near_appointment_hours: 2 },
    "Nước Tiểu": { near_appointment_hours: 1 },
    "Sinh hóa": { near_appointment_hours: 2 },
    "Tế bào máu Laser ( XT2000i )": { near_appointment_hours: 1 },
    "Tinh Dịch Đồ": { far_appointment_days: 1 },
    "Vi Sinh": { far_appointment_days: 3 },
    "Vi Sinh 02": { far_appointment_days: 2 },
};

const addTestListsFromCSV = async () => {
    const add = await askQuestion("Do you want to add Test Lists from CSV?");
    if (!add) {
        console.log(`${ICONS.info} Skipped adding Test Lists.`);
        return;
    }

    // Get admin user ID for created_by and updated_by fields
    const adminUser = await userRepository.findUserByUsername("admin");
    if (!adminUser) {
        console.log(`${ICONS.error} Admin user not found. Please create users first.`);
        return;
    }

    // Get all sample types
    const sampleTypes = await sampleTypeRepository.findAll();
    const sampleTypeMap = Object.fromEntries(
        sampleTypes.map((type) => [type.sample_type_code, type._id])
    );

    // Get all test indices
    const testIndices = await testIndexRepository.findAll();
    const testIndexMap = Object.fromEntries(
        testIndices.map((index) => [index.test_index_code, index._id])
    );

    // Read test lists from CSV file
    const csvFilePath = path.join(__dirname, 'data', 'test_lists.csv');
    console.log(`${ICONS.info} Reading test lists from ${csvFilePath}`);
    
    const csvData = readCSV<{
        test_list_name: string;
        description: string;
        sample_type_code: string;
        test_indices_json: string;
    }>(csvFilePath);
    
    if (csvData.length === 0) {
        console.log(`${ICONS.error} No test lists found in CSV file.`);
        return;
    }
    
    console.log(`${ICONS.info} Found ${csvData.length} test lists in CSV file.`);
    
    let createdCount = 0;
    for (const item of csvData) {
        try {
            const sampleTypeId = sampleTypeMap[item.sample_type_code];
            if (!sampleTypeId) {
                console.log(`${ICONS.error} Sample type ${item.sample_type_code} not found. Skipping test list ${item.test_list_name}.`);
                continue;
            }
            
            // Parse test indices JSON
            let testIndicesData: any[] = [];
            try {
                testIndicesData = JSON.parse(item.test_indices_json);
            } catch (parseError) {
                console.log(`${ICONS.error} Invalid JSON in test_indices_json for ${item.test_list_name}. Skipping.`);
                continue;
            }

            // Process and validate test indices
            const processedTestIndices = [];
            for (const testIndexItem of testIndicesData) {
                const testIndexId = testIndexMap[testIndexItem.test_index_id];
                if (!testIndexId) {
                    console.log(`${ICONS.error} Test index ${testIndexItem.test_index_id} not found. Skipping this index.`);
                    continue;
                }

                // Find the test index to get its details
                const testIndex = testIndices.find(ti => ti.test_index_code === testIndexItem.test_index_id);
                if (!testIndex) {
                    console.log(`${ICONS.error} Test index details for ${testIndexItem.test_index_id} not found.`);
                    continue;
                }

                processedTestIndices.push({
                    test_index_id: new Types.ObjectId(testIndexId),
                    test_index_code: testIndex.test_index_code,
                    index_name: testIndex.index_name,
                    unit: testIndexItem.unit || '',
                    order: testIndexItem.order || 1,
                    range_age: testIndexItem.range_age || '',
                    ranges: testIndexItem.ranges || {}
                });
            }
            
            if (processedTestIndices.length === 0) {
                console.log(`${ICONS.error} No valid test indices found for test list ${item.test_list_name}. Skipping.`);
                continue;
            }
            
            const testList = {
                test_list_name: item.test_list_name,
                description: item.description,
                status: true,
                created_by: adminUser._id,
                sample_type: new Types.ObjectId(sampleTypeId),
                test_indices: processedTestIndices,
                ...(APPOINTMENT_BY_NAME[item.test_list_name] ?? { near_appointment_hours: 2 }),
            };

            const existingTestList = await testListRepository.findTestListByName(testList.test_list_name);
            
            if (!existingTestList) {
                await testListRepository.create(testList);
                createdCount++;
                console.log(`${ICONS.success} Test List '${testList.test_list_name}' added successfully with ${processedTestIndices.length} test indices.`);
            } else {
                console.log(`${ICONS.info} Test List with name ${testList.test_list_name} already exists.`);
            }
        } catch (err: any) {
            console.error(`${ICONS.error} Error creating test list:`, err.message);
        }
    }
    
    console.log(`${ICONS.success} ${createdCount} new test lists added successfully.`);
};

// Tạo danh mục dịch vụ xét nghiệm (Test Catalogues) từ CSV
const addTestCataloguesFromCSV = async () => {
    const add = await askQuestion("Do you want to add Test Catalogues from CSV?");
    if (!add) {
        console.log(`${ICONS.info} Skipped adding Test Catalogues.`);
        return;
    }

    // Get admin user ID for created_by and updated_by fields
    const adminUser = await userRepository.findUserByUsername("admin");
    if (!adminUser) {
        console.log(`${ICONS.error} Admin user not found. Please create users first.`);
        return;
    }

    // Get all test lists
    const testLists = await testListRepository.findAll();
    const testListMap = Object.fromEntries(
        testLists.map((list) => [list.test_list_name, list._id])
    );

    // Read test catalogues from CSV file
    const csvFilePath = path.join(__dirname, 'data', 'test_catalogues.csv');
    console.log(`${ICONS.info} Reading test catalogues from ${csvFilePath}`);
    
    const csvData = readCSV<{
        test_catalogue_name: string;
        description: string;
        test_list_names: string;
    }>(csvFilePath);
    
    if (csvData.length === 0) {
        console.log(`${ICONS.error} No test catalogues found in CSV file.`);
        return;
    }
    
    console.log(`${ICONS.info} Found ${csvData.length} test catalogues in CSV file.`);
    
    let createdCount = 0;
    for (const item of csvData) {
        try {
            const testListNames = item.test_list_names.split(';').map(name => name.trim());
            const testListIds = testListNames
                .map(name => testListMap[name])
                .filter(id => id);

            const missingNames = testListNames.filter(name => !testListMap[name]);
            if (missingNames.length > 0) {
                console.log(`${ICONS.info} Catalogue '${item.test_catalogue_name}': skipped unknown test list name(s): ${missingNames.join('; ')}`);
            }

            if (testListIds.length === 0) {
                console.log(`${ICONS.error} No valid test lists found for test catalogue ${item.test_catalogue_name}. Skipping.`);
                continue;
            }
            
            const testCatalogue = {
                test_catalogue_name: item.test_catalogue_name,
                description: item.description,
                status: true,
                created_by: adminUser._id,
                test_lists: testListIds,
            };

            const existingTestCatalogue = await testCatalogueRepository.findTestCatalogueByName(testCatalogue.test_catalogue_name);
            
            if (!existingTestCatalogue) {
                const createdCatalogue = await testCatalogueRepository.create(testCatalogue);
                
                // Update test lists with test catalogue references
                for (const testListId of testListIds) {
                    await testListRepository.updateById(testListId.toString(), {
                        test_catalogue: [createdCatalogue._id],
                    });
                }
                
                createdCount++;
                console.log(`${ICONS.success} Test Catalogue '${testCatalogue.test_catalogue_name}' added successfully.`);
            } else {
                console.log(`${ICONS.info} Test Catalogue with name ${testCatalogue.test_catalogue_name} already exists.`);
            }
        } catch (err: any) {
            console.error(`${ICONS.error} Error creating test catalogue:`, err.message);
        }
    }
    
    console.log(`${ICONS.success} ${createdCount} new test catalogues added successfully.`);
};

// Tạo keys
const addKeysFromCSV = async (): Promise<number> => {
    const add = await askQuestion("Bạn có muốn tạo các Keys không?");
    if (!add) {
        console.log(`${ICONS.info} Đã bỏ qua việc tạo Keys.`);
        return 0;
    }

    // Lấy thông tin người dùng admin
    const admin = await userRepository.findUserByUsername("admin");
    if (!admin) {
        console.log(`${ICONS.error} Không tìm thấy tài khoản admin. Vui lòng tạo người dùng trước.`);
        return 0;
    }

    // Số lượng keys cần tạo
    const keyCount = 10;
    console.log(`${ICONS.info} Tạo ${keyCount} keys mới...`);
    
    // Tạo danh sách keys
    const keys: Partial<IKey>[] = [];
    for (let i = 1; i <= keyCount; i++) {
        keys.push({
            key_value: randomUUID(),
            status: KeyStatus.UNUSED,
            exp: 60, // 60 ngày
            created_by: admin._id,
        });
    }

    let createdCount = 0;
    for (const key of keys) {
        try {
            await KeyModel.create(key);
            console.log(`${ICONS.success} Đã tạo Key: ${key.key_value!.substring(0, 8)}...`);
            createdCount++;
        } catch (error) {
            console.error(`${ICONS.error} Lỗi khi tạo Key:`, error);
        }
    }

    return createdCount;
};

// Tạo workstations từ CSV
const addWorkstationsFromCSV = async (): Promise<IWorkstation[]> => {
    const add = await askQuestion("Bạn có muốn tạo các Workstation không?");
    if (!add) {
        console.log(`${ICONS.info} Đã bỏ qua việc tạo Workstations.`);
        return [];
    }

    // Lấy thông tin người dùng admin
    const admin = await userRepository.findUserByUsername("admin");
    if (!admin) {
        console.log(`${ICONS.error} Không tìm thấy tài khoản admin. Vui lòng tạo người dùng trước.`);
        return [];
    }

    // Lấy các keys chưa sử dụng
    const unusedKeys = await KeyModel.find({ status: KeyStatus.UNUSED });
    if (unusedKeys.length === 0) {
        console.log(`${ICONS.error} Không có keys chưa sử dụng. Vui lòng tạo keys trước.`);
        return [];
    }

    // Read workstations from CSV file
    const csvFilePath = path.join(__dirname, 'data', 'workstations.csv');
    console.log(`${ICONS.info} Reading workstations from ${csvFilePath}`);
    
    const csvData = readCSV<{
        name: string;
        workstation_link: string;
        status: string;
    }>(csvFilePath);
    
    if (csvData.length === 0) {
        console.log(`${ICONS.error} No workstations found in CSV file.`);
        return [];
    }
    
    console.log(`${ICONS.info} Found ${csvData.length} workstations in CSV file.`);
    
    // Check if we have enough keys
    if (unusedKeys.length < csvData.length) {
        console.log(`${ICONS.error} Not enough unused keys for all workstations. Need ${csvData.length}, have ${unusedKeys.length}.`);
        return [];
    }

    const createdWorkstations: IWorkstation[] = [];
    let keyIndex = 0;

    for (const item of csvData) {
        try {
            const existingWorkstation = await WorkstationModel.findOne({ name: item.name });
            if (existingWorkstation) {
                console.log(`${ICONS.info} Workstation '${item.name}' đã tồn tại.`);
                createdWorkstations.push(existingWorkstation);
                continue;
            }

            // Lấy key tương ứng
            const key = unusedKeys[keyIndex++];
            const statusNum = parseInt(item.status);

            // Tạo workstation
            const newWorkstation = new WorkstationModel({
                name: item.name,
                workstation_link: item.workstation_link,
                status: statusNum,
                created_by: admin._id,
                key: key._id,
                devices: [], // Ban đầu chưa có thiết bị nào
            });

            const savedWorkstation = await newWorkstation.save();

            // Cập nhật key nếu workstation đang active
            if (statusNum === WorkstationStatus.ACTIVE) {
                const now = new Date();
                const endDate = new Date();
                endDate.setDate(now.getDate() + key.exp); // Ngày hết hạn = ngày hiện tại + số ngày hạn sử dụng

                await KeyModel.findByIdAndUpdate(key._id, {
                    status: KeyStatus.USED,
                    used_at: now,
                    end_at: endDate,
                    assigned_workstation: savedWorkstation._id,
                });
            }

            createdWorkstations.push(savedWorkstation);
            console.log(`${ICONS.success} Đã tạo Workstation: ${item.name}`);
        } catch (error) {
            console.error(`${ICONS.error} Lỗi khi tạo Workstation:`, error);
        }
    }

    return createdWorkstations;
};

// Tạo devices từ CSV
const addDevicesFromCSV = async (workstations: IWorkstation[]): Promise<void> => {
    const add = await askQuestion("Bạn có muốn tạo các Device không?");
    if (!add) {
        console.log(`${ICONS.info} Đã bỏ qua việc tạo Devices.`);
        return;
    }

    // Lấy thông tin người dùng admin
    const admin = await userRepository.findUserByUsername("admin");
    if (!admin) {
        console.log(`${ICONS.error} Không tìm thấy tài khoản admin. Vui lòng tạo người dùng trước.`);
        return;
    }

    // Nếu không có workstations được truyền vào, thử lấy từ database
    if (!workstations || workstations.length === 0) {
        workstations = await WorkstationModel.find();
        if (workstations.length === 0) {
            console.log(`${ICONS.error} Không có workstation nào. Vui lòng tạo workstation trước.`);
            return;
        }
    }

    // Map workstations theo tên để dễ tìm kiếm
    const workstationMap: Record<string, IWorkstation> = {};
    workstations.forEach((ws) => {
        workstationMap[ws.name] = ws;
    });

    // Lấy sample types
    const sampleTypes = await sampleTypeRepository.findAll();
    if (sampleTypes.length === 0) {
        console.log(`${ICONS.error} Không có loại mẫu nào. Vui lòng tạo loại mẫu trước.`);
        return;
    }

    // Map sample types để dễ tìm kiếm
    const sampleTypeMap: Record<string, Types.ObjectId> = {};
    sampleTypes.forEach((type) => {
        sampleTypeMap[type.sample_type_code] = type._id;
    });

    // Lấy test indices
    const testIndices = await testIndexRepository.findAll();
    if (testIndices.length === 0) {
        console.log(`${ICONS.error} Không có chỉ số xét nghiệm nào. Vui lòng tạo chỉ số xét nghiệm trước.`);
        return;
    }

    // Map test indices để dễ tìm kiếm
    const testIndexMap: Record<string, Types.ObjectId> = {};
    testIndices.forEach((index) => {
        testIndexMap[index.test_index_code] = index._id;
    });

    // Read devices from CSV file
    const csvFilePath = path.join(__dirname, 'data', 'devices.csv');
    console.log(`${ICONS.info} Reading devices from ${csvFilePath}`);
    
    const csvData = readCSV<{
        device_code: string;
        device_type: string;
        device_protocol: string;
        ip_device: string;
        device_name: string;
        supplier: string;
        status: string;
        technical_link_type: string;
        connection_details: string;
        sample_type_code: string;
        workstation_name: string;
        device_test_indexes: string;
    }>(csvFilePath);
    
    if (csvData.length === 0) {
        console.log(`${ICONS.error} No devices found in CSV file.`);
        return;
    }
    
    console.log(`${ICONS.info} Found ${csvData.length} devices in CSV file.`);

    let createdCount = 0;
    for (const item of csvData) {
        try {
            const existingDevice = await DeviceModel.findOne({ device_code: item.device_code });
            if (existingDevice) {
                console.log(`${ICONS.info} Device '${item.device_name}' đã tồn tại.`);
                continue;
            }
            
            // Get workstation
            const workstation = workstationMap[item.workstation_name];
            if (!workstation) {
                console.log(`${ICONS.error} Workstation '${item.workstation_name}' not found. Skipping device ${item.device_name}.`);
                continue;
            }
            
            // Get sample type
            const sampleTypeId = sampleTypeMap[item.sample_type_code];
            if (!sampleTypeId) {
                console.log(`${ICONS.error} Sample type '${item.sample_type_code}' not found. Skipping device ${item.device_name}.`);
                continue;
            }
            
            // Parse connection details
            let connectionDetails;
            try {
                connectionDetails = JSON.parse(item.connection_details);
            } catch (error) {
                console.error(`${ICONS.error} Invalid connection details for device ${item.device_name}:`, error);
                continue;
            }
            
            // Create technical link
            const technicalLink: Partial<ITechnicalLink> = {};
            switch (item.technical_link_type) {
                case 'tcp_client':
                    technicalLink.tcp_client = connectionDetails;
                    break;
                case 'tcp_server':
                    technicalLink.tcp_server = connectionDetails;
                    break;
                case 'serial':
                    technicalLink.serial = connectionDetails;
                    break;
                default:
                    console.log(`${ICONS.error} Unknown technical link type: ${item.technical_link_type}`);
                    continue;
            }
            
            // Parse device test indexes
            const deviceTestIndexes: Partial<IDeviceTestIndex>[] = [];
            if (item.device_test_indexes) {
                const indexEntries = item.device_test_indexes.split(';');
                for (const entry of indexEntries) {
                    if (!entry.trim()) continue;
                    
                    const parts = entry.split(':');
                    if (parts.length === 4) {
                        const [deviceIndexCode, deviceUnit, convertTo, testIndexCode] = parts;
                        const testIndexId = testIndexMap[testIndexCode];
                        if (testIndexId) {
                            deviceTestIndexes.push({
                                device_test_index: deviceIndexCode,
                                device_unit: deviceUnit,
                                convert_to: parseFloat(convertTo),
                                status: true,
                                test_index: testIndexId
                            });
                        }
                    }
                }
            }
            
            // Create device
            const device = new DeviceModel({
                device_code: item.device_code,
                device_type: item.device_type,
                device_protocol: item.device_protocol,
                ip_device: item.ip_device,
                device_name: item.device_name,
                supplier: item.supplier,
                status: parseInt(item.status),
                created_by: admin._id,
                technical_link: technicalLink,
                sample_type: sampleTypeId,
                workstation: (workstation as any)._id,
                device_test_indexes: deviceTestIndexes
            });
            
            const createdDevice = await device.save();
            
            // Cập nhật workstation với device mới
            await WorkstationModel.findByIdAndUpdate((workstation as any)._id, {
                $push: { devices: createdDevice._id }
            });
            
            console.log(`${ICONS.success} Đã tạo Device: ${item.device_name}`);
            createdCount++;
        } catch (error) {
            console.error(`${ICONS.error} Lỗi khi tạo Device:`, error);
        }
    }
    
    console.log(`${ICONS.success} Created ${createdCount} devices successfully.`);
};

// Hàm tạo các test requests
const addTestRequests = async (): Promise<void> => {
    const add = await askQuestion("Bạn có muốn tạo các Test Requests không?");
    if (!add) {
        console.log(`${ICONS.info} Đã bỏ qua việc tạo Test Requests.`);
        return;
    }

    // Lấy thông tin người dùng cần thiết
    const admin = await userRepository.findUserByUsername("admin");
    if (!admin) {
        console.log(
            `${ICONS.error} Không tìm thấy tài khoản admin. Vui lòng tạo người dùng trước.`
        );
        return;
    }

    // Lấy danh sách test lists
    const testLists = await testListRepository.findAll();
    if (testLists.length < 3) {
        console.log(
            `${ICONS.error} Không đủ test lists. Vui lòng tạo test lists trước.`
        );
        return;
    }

    // Lấy devices để gán cho các mẫu có status 3 hoặc 4
    const devices = await DeviceModel.find().populate(
        "device_test_indexes.test_index"
    );
    if (devices.length === 0) {
        console.log(
            `${ICONS.error} Không tìm thấy thiết bị nào. Vui lòng tạo thiết bị trước.`
        );
        return;
    }

    // Map devices theo sample type
    const devicesBySampleType: Record<string, IDevice[]> = {};
    devices.forEach((device) => {
        const sampleTypeId = device.sample_type.toString();
        if (!devicesBySampleType[sampleTypeId]) {
            devicesBySampleType[sampleTypeId] = [];
        }
        devicesBySampleType[sampleTypeId].push(device);
    });

    // Thông tin các bệnh nhân mẫu
    const patients: IPatientInfor[] = [
        {
            patient_code: "PAT001",
            patient_name: "Nguyễn Văn A",
            dob: new Date("1980-05-15"),
            gender: Gender.MALE,
            address: "123 Nguyễn Trãi, Quận 1, TP.HCM",
            phone: "0901234567",
            insurance_info: "BHYT12345678 - 2020-01-01T00:00:00.000Z - 2025-01-01T00:00:00.000Z",
            height: 170,
            weight: 70,
            blood_pressure: 120,
        },
        {
            patient_code: "PAT002",
            patient_name: "Trần Thị B",
            dob: new Date("1992-08-22"),
            gender: Gender.FEMALE,
            address: "456 Lê Lợi, Quận 5, TP.HCM",
            phone: "0912345678",
            insurance_info: "BHYT87654321 - 2021-05-01T00:00:00.000Z - 2026-05-01T00:00:00.000Z",
            height: 160,
            weight: 55,
            blood_pressure: 110,
        },
        {
            patient_code: "PAT003",
            patient_name: "Phạm Văn C",
            dob: new Date("1975-03-10"),
            gender: Gender.MALE,
            address: "789 Điện Biên Phủ, Quận 3, TP.HCM",
            phone: "0923456789",
            insurance_info: "BHYT13579246 - 2019-03-10T00:00:00.000Z - 2024-03-10T00:00:00.000Z",
            height: 175,
            weight: 80,
            blood_pressure: 130,
        },
        {
            patient_code: "PAT004",
            patient_name: "Lê Thị D",
            dob: new Date("1988-11-30"),
            gender: Gender.FEMALE,
            address: "321 Nguyễn Đình Chiểu, Quận Phú Nhuận, TP.HCM",
            phone: "0934567890",
            weight: 60,
            height: 165,
            blood_pressure: 115,
        },
    ];

    // Tạo PatientModel cho các bệnh nhân mẫu nếu chưa tồn tại
    for (const patient of patients) {
        try {
            const existingPatient = await PatientModel.findOne({ patient_code: patient.patient_code });
            if (existingPatient) {
                console.log(`${ICONS.info} Patient '${patient.patient_code}' đã tồn tại.`);
                continue;
            }
            await PatientModel.create({
                ...patient,
                created_by: admin._id,
            });
            console.log(`${ICONS.success} Đã tạo Patient: ${patient.patient_code}`);
        } catch (error) {
            console.error(`${ICONS.error} Lỗi khi tạo Patient:`, error);
        }
    }

    // Thông tin các bác sĩ
    const doctorInfos: IDoctorInfor[] = [
        {
            doctor_name: "Bác sĩ Nguyễn Văn Khoa",
            department: "Khoa Xét Nghiệm",
            doctoral_degree: "Bác sĩ CK II",
            diagnostic: "Khám sức khỏe định kỳ",
        },
        {
            doctor_name: "Bác sĩ Trần Thị Minh",
            department: "Khoa Nội Tổng hợp",
            doctoral_degree: "Bác sĩ CK I",
            diagnostic: "Theo dõi điều trị",
        },
        {
            doctor_name: "Bác sĩ Lê Văn Tâm",
            department: "Khoa Cấp cứu",
            doctoral_degree: "Bác sĩ",
            diagnostic: "Cấp cứu - Theo dõi gấp",
        },
    ];

    // Kiểu dữ liệu kết quả của hàm createSample
    interface CreateSampleResult {
        sample: ISample;
        device: IDevice | null;
    }

    // Hàm tạo mẫu dựa trên trạng thái
    const createSample = async (
        testList: ITestList,
        status: number
    ): Promise<CreateSampleResult> => {
        const sample = new SampleModel({
            ordinal_number: 1,
            sample_type: testList.sample_type!._id,
            created_by: admin._id,
        });

        // Nếu status là 2 hoặc 4 thì thêm sample_date
        if (
            status === TestRequestTestListStatus.SAMPLED ||
            status === TestRequestTestListStatus.PROCESSING ||
            status === TestRequestTestListStatus.COMPLETED
        ) {
            sample.sample_date = new Date();
        }

        // Nếu status là 3 hoặc 4 thì thêm devices vào mảng
        let selectedDevice: IDevice | null = null;
        if (
            status === TestRequestTestListStatus.PROCESSING ||
            status === TestRequestTestListStatus.COMPLETED
        ) {
            const compatibleDevices =
                devicesBySampleType[testList.sample_type!._id.toString()] || [];
            if (compatibleDevices.length > 0) {
                selectedDevice = compatibleDevices[0];
                sample.devices = [(selectedDevice as any)._id];
            }
        }

        const savedSample = await sample.save();
        return { sample: savedSample, device: selectedDevice };
    };

    // Hàm tạo test result cho mẫu có status 4
    const createTestResult = async (
        sample: ISample,
        testList: ITestList,
        device: IDevice | null
    ): Promise<ITestResult> => {
        // Tạo mảng kết quả dựa trên device_test_indexes của thiết bị
        const resultValues: IResult[] = [];

        // Nếu có thiết bị được chọn
        if (device) {
            // Lấy các chỉ số xét nghiệm của test list
            // @ts-ignore
            const populatedTestList = await testList.populate("test_indices");

            // Duyệt qua các test index của thiết bị
            device.device_test_indexes.forEach((deviceTestIndex) => {
                // @ts-ignore
                const testIndexId = deviceTestIndex.test_index._id.toString();

                // Tạo một giá trị mẫu cho chỉ số này
                // @ts-ignore
                const mockValue = generateMockValue(deviceTestIndex.device_test_index);

                resultValues.push({
                    // @ts-ignore
                    lis_lab_indicator_id: deviceTestIndex.device_test_index,
                    lab_indicator_value: mockValue,
                    status: false, // Chưa được phê duyệt
                });
            });
        }

        const testResult = new TestResultModel({
            sample_code: sample.sample_code,
            status: TestResultStatus.IN_REVIEW,
            status_logs: [
                `${TestResultStatus.IN_REVIEW} - ${new Date().toISOString()} - ${admin.username}`,
            ],
            ordinal_number: 1,
            created_by: admin._id,
            device_value: resultValues,
        });

        const savedResult = await testResult.save();

        // Cập nhật mẫu với reference tới test result
        sample.test_result = savedResult._id;
        // @ts-ignore
        await sample.save();

        return savedResult;
    };

    // Hàm tạo giá trị mẫu cho từng loại chỉ số
    const generateMockValue = (testIndexCode: string): string => {
        const ranges: Record<string, { min: number|string; max: number|string }> = {
            // Glucose và Lipid Profile
            GLU: { min: 70, max: 100 },
            CHOL: { min: 0, max: 200 },
            HDL: { min: 40, max: 100 },
            LDL: { min: 0, max: 100 },
            TG: { min: 0, max: 150 },

            // Hematology - Tổng quát
            HGB: { min: 12.0, max: 16.0 },
            HCT: { min: 36.0, max: 48.0 },
            WBC: { min: 4000, max: 11000 },
            RBC: { min: 4.2, max: 5.4 },
            PLT: { min: 150000, max: 450000 },

            // Chức năng gan
            AST: { min: 0, max: 40 },
            ALT: { min: 0, max: 40 },
            ALP: { min: 44, max: 147 },
            GGT: { min: 0, max: 55 },

            // Chức năng thận
            BUN: { min: 7, max: 20 },
            CREA: { min: 0.6, max: 1.2 },
            UA: { min: 3.5, max: 7.2 },

            // Protein
            TP: { min: 6.3, max: 8.2 },
            ALB: { min: 3.5, max: 5.0 },

            // Bilirubin
            TBIL: { min: 0.2, max: 1.2 },
            DBIL: { min: 0.0, max: 0.3 },

            // Điện giải
            CA: { min: 8.5, max: 10.5 },
            MG: { min: 1.8, max: 2.4 },
            PHOS: { min: 2.5, max: 4.5 },
            NA: { min: 136, max: 145 },
            K: { min: 3.5, max: 5.1 },
            CL: { min: 98, max: 107 },
            CO2: { min: 22, max: 29 },

            // Viêm và sắt
            CRP: { min: 0, max: 3.0 },
            FERR: { min: 12, max: 300 },
            FE: { min: 60, max: 170 },
            TIBC: { min: 250, max: 400 },
            TRANS: { min: 200, max: 360 },

            // Tuyến giáp
            TSH: { min: 0.27, max: 4.2 },
            T4: { min: 4.5, max: 12.0 },
            FT4: { min: 0.93, max: 1.7 },
            T3: { min: 80, max: 200 },
            FT3: { min: 2.0, max: 4.4 },

            // Tumor markers
            PSA: { min: 0, max: 4.0 },
            AFP: { min: 0, max: 10 },
            CEA: { min: 0, max: 5.0 },
            CA125: { min: 0, max: 35 },

            // Đường huyết dài hạn
            HBA1C: { min: 4.0, max: 5.6 },

            // Chỉ số hồng cầu
            MCV: { min: 80, max: 100 },
            MCH: { min: 27, max: 31 },
            MCHC: { min: 32, max: 36 },
            RDW: { min: 11.5, max: 14.5 },

            // Tiểu cầu
            MPV: { min: 7.4, max: 10.4 },

            // Bạch cầu phân loại (%)
            NEUT: { min: 50, max: 70 },
            LYMPH: { min: 20, max: 40 },
            MONO: { min: 2, max: 8 },
            EOS: { min: 1, max: 4 },
            BASO: { min: 0, max: 1 },

            // Xét nghiệm định tính - Hepatitis
            HBeAg: { min: "Âm tính", max: "Dương tính" },
            HBsAg: { min: "Âm tính", max: "Dương tính" },
            "Anti-HBs": { min: "Âm tính", max: "Dương tính" },
            "Anti-HBc": { min: "Âm tính", max: "Dương tính" },
            "Anti-HCV": { min: "Âm tính", max: "Dương tính" },

            // Xét nghiệm định tính khác
            HIV: { min: "Âm tính", max: "Dương tính" },
            RF: { min: "Âm tính", max: "Dương tính" },
            ANA: { min: "Âm tính", max: "Dương tính" },
            RPR: { min: "Âm tính", max: "Dương tính" },
            MONO_TEST: { min: "Âm tính", max: "Dương tính" },
            OCCULT_BLOOD: { min: "Âm tính", max: "Dương tính" },
            PREG: { min: "Âm tính", max: "Dương tính" },

            // Xét nghiệm vi sinh
            SARS_COV2: { min: "Âm tính", max: "Dương tính" },
            STREP: { min: "Âm tính", max: "Dương tính" },
            INFLU_A: { min: "Âm tính", max: "Dương tính" },
            INFLU_B: { min: "Âm tính", max: "Dương tính" },
            RSV: { min: "Âm tính", max: "Dương tính" },
            DENGUE: { min: "Âm tính", max: "Dương tính" },
            MALARIA: { min: "Âm tính", max: "Dương tính" },

            // Nước tiểu
            PH_URINE: { min: 4.6, max: 8.0 },
            PROTEIN_URINE: { min: "Âm tính", max: "+3" },
            GLUCOSE_URINE: { min: "Âm tính", max: "Dương tính" },
            KETONE_URINE: { min: "Âm tính", max: "Dương tính" },
            NITRITE_URINE: { min: "Âm tính", max: "Dương tính" },
            BILIRUBIN_URINE: { min: "Âm tính", max: "Dương tính" },
            UROBILINOGEN_URINE: { min: "Bình thường", max: "Bất thường" },
            LEUKOCYTE_URINE: { min: "Âm tính", max: "Dương tính" },
            RBC_URINE: { min: "Âm tính", max: "Dương tính" },
            SPECIFIC_GRAVITY: { min: 1.003, max: 1.030 },

            // Chỉ số bổ sung
            RDW_CV: { min: 11.5, max: 14.5 },
            RDW_SD: { min: 39, max: 46 },
            PDW: { min: 9.0, max: 17.0 },
            PCT: { min: 0.2, max: 0.5 },
            P_LCR: { min: 15, max: 45 },

            // Đếm tế bào tuyệt đối
            NEUT_COUNT: { min: 2000, max: 7500 },
            LYMPH_COUNT: { min: 1000, max: 4000 },
            MONO_COUNT: { min: 200, max: 900 },
            EOS_COUNT: { min: 50, max: 400 },
            BASO_COUNT: { min: 0, max: 100 },
            IG_COUNT: { min: 0, max: 120 },
            IG_PERCENT: { min: 0, max: 2.0 },
            NRBC_COUNT: { min: 0, max: 0 },
            NRBC_PERCENT: { min: 0, max: 0 },

            // Đông máu
            FIBRINOGEN: { min: 200, max: 400 },
            PT_RATIO: { min: 0.8, max: 1.2 },
            PT_TIME: { min: 11, max: 13 },
            INR: { min: 0.8, max: 1.2 },
            APTT: { min: 25, max: 35 },

            // Khí máu
            PCO2: { min: 35, max: 45 },
            PO2: { min: 80, max: 100 },
            HCO3: { min: 22, max: 26 },
            BE: { min: -2, max: 2 },
            SO2: { min: 95, max: 100 },
            TCO2: { min: 22, max: 29 },

            // Điện giải khí máu
            KALIUM: { min: 3.5, max: 5.1 },
            NATRIUM: { min: 136, max: 145 },
            CHLOR: { min: 98, max: 107 },
            ICA: { min: 4.6, max: 5.3 },

            // Trùng lặp với alias khác
            HBA1C_GLYCATED: { min: 4.0, max: 5.6 },
            CK_TIME: { min: 26, max: 36 },
            PT_RATIO_ALT: { min: 0.8, max: 1.2 },
            PT_TIME_ALT: { min: 11, max: 13 },
            FIBRINOGEN_ALT: { min: 200, max: 400 }
        };

        const range = ranges[testIndexCode] || { min: 0, max: 100 };
        // Nếu giá trị là định tính (ví dụ: "Âm tính", "Dương tính"), trả về ngẫu nhiên giữa hai giá trị
        if (typeof range.min === 'string' && typeof range.max === 'string') {
            return Math.random() < 0.5 ? range.min : range.max;
        }

        // Nếu là giá trị số, đảm bảo các giá trị được chuyển đổi thành số trước khi tính toán
        const minValue = typeof range.min === 'string' ? parseFloat(range.min) : range.min;
        const maxValue = typeof range.max === 'string' ? parseFloat(range.max) : range.max;
        
        const value = (
            Math.random() * (maxValue - minValue) + minValue
        ).toFixed(1);

        return value.toString();
    };

    // Định nghĩa kiểu cho cấu hình TestList
    interface TestListConfig {
        testList: ITestList;
        status: number;
    }

    // Định nghĩa kiểu cho cấu hình TestRequest
    interface TestRequestConfig {
        priority: number;
        doctorInfo: IDoctorInfor;
        patient: IPatientInfor;
        testLists: TestListConfig[];
        requestStatus: number;
    }

    // Cấu hình các test request cần tạo
    const testRequestConfigs: TestRequestConfig[] = [
        {
            // Khẩn cấp với test list đang chờ lấy mẫu
            priority: TestRequestPriority.EMERGENCY,
            doctorInfo: doctorInfos[2], // Bác sĩ Cấp cứu
            patient: patients[0],
            testLists: [
                {
                    testList: testLists[0],
                    status: TestRequestTestListStatus.WAITINGFORSAMPLING,
                },
            ],
            requestStatus: TestRequestStatus.PROCESSING,
        },
        {
            // Ưu tiên cấp 1 với test list đã lấy mẫu
            priority: TestRequestPriority.LEVEL_1,
            doctorInfo: doctorInfos[1],
            patient: patients[1],
            testLists: [
                {
                    testList: testLists[1],
                    status: TestRequestTestListStatus.SAMPLED,
                },
            ],
            requestStatus: TestRequestStatus.PROCESSING,
        },
        {
            // Bình thường với test list đang xử lý
            priority: TestRequestPriority.NORMAL,
            doctorInfo: doctorInfos[0],
            patient: patients[2],
            testLists: [
                {
                    testList: testLists[2],
                    status: TestRequestTestListStatus.PROCESSING,
                },
            ],
            requestStatus: TestRequestStatus.PROCESSING,
        },
        {
            // Bình thường với test list đã hoàn thành
            priority: TestRequestPriority.NORMAL,
            doctorInfo: doctorInfos[0],
            patient: patients[3],
            testLists: [
                {
                    testList: testLists[0],
                    status: TestRequestTestListStatus.COMPLETED,
                },
            ],
            requestStatus: TestRequestStatus.COMPLETED,
        }
    ];

    // Tạo các test request
    for (const config of testRequestConfigs) {
        try {
            // Chuẩn bị test lists cho request này
            const testListDocs: Partial<ITestListDoc>[] = [];

            for (const testListConfig of config.testLists) {
                // Tạo mẫu với các thiết lập phù hợp dựa trên trạng thái
                const { sample, device } = await createSample(
                    testListConfig.testList,
                    testListConfig.status
                );

                // Đối với test list đã hoàn thành, tạo kết quả xét nghiệm
                if (
                    testListConfig.status ===
                    TestRequestTestListStatus.COMPLETED
                ) {
                    await createTestResult(
                        sample,
                        testListConfig.testList,
                        device
                    );
                }

                // Tạo status logs cho test list này
                const statusLogs: string[] = [];
                for (let i = 1; i <= testListConfig.status; i++) {
                    statusLogs.push(
                        `${i} - ${new Date().toISOString()} - ${admin.username}`
                    );
                }

                // Thêm test list này vào test request
                testListDocs.push({
                    test_list_name: testListConfig.testList.test_list_name,
                    test_list_code: testListConfig.testList.test_list_code,
                    status_logs: statusLogs,
                    status: testListConfig.status,
                    // @ts-ignore
                    test_list: testListConfig.testList._id,
                    near_appointment: testListConfig.status >= TestRequestTestListStatus.SAMPLED ? new Date(Date.now() + 60 * 60 * 1000) : undefined,
                    far_appointment: testListConfig.status >= TestRequestTestListStatus.SAMPLED ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) : undefined,
                    test_execution: [
                        {
                            ordinal_number: 1,
                            // @ts-ignore
                            sample: sample._id,
                            sample_code: sample.sample_code,
                        },
                    ],
                });
            }

            // Tạo test request
            const testRequest = new TestRequestModel({
                request_date: new Date(),
                priority: config.priority,
                doctor_infor: config.doctorInfo,
                patient_infor: config.patient,
                status_logs: [
                    `${config.requestStatus} - ${new Date().toISOString()} - ${
                        admin.username
                    }`,
                ],
                status: config.requestStatus,
                created_by: admin._id,
                test_lists: testListDocs,
            });

            await testRequest.save();
            console.log(
                `${ICONS.success} Đã tạo test request với mã: ${testRequest.test_request_code}`
            );
        } catch (error) {
            console.error(`${ICONS.error} Lỗi khi tạo test request:`, error);
        }
    }

    console.log(`${ICONS.success} Tất cả test request đã được tạo thành công.`);
};

// Main function
const main = async () => {
    // Create the data directory if it doesn't exist
    checkDataDirectory();
    
    await connectToDB();
    await addPermissions();
    await addRoles();
    await addUsers();

    // Use CSV data for these functions
    await addSampleTypesFromCSV();
    await addTestIndicesFromCSV();
    await addTestListsFromCSV();
    await addTestCataloguesFromCSV();

    // Enhanced versions with more data
    await addKeysFromCSV();
    const workstations = await addWorkstationsFromCSV();
    await addDevicesFromCSV(workstations);
    await addTestRequests();

    console.log(`${ICONS.success} Setup completed.`);
    process.exit(0);
};

// Execute the main function
main().catch((err) => {
    console.error(`${ICONS.error} Error in setup:`, err.message);
    process.exit(1);
});
