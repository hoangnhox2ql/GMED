export enum Permissions {
    // System Configuration
    MANAGE_SYSTEM_CONFIG = "system.manage_config",

    // Patient Resources
    LIST_ALL_PATIENTS = "patient.list_all",
    GET_PATIENT = "patient.get",
    
    // Permission Resources
    LIST_ALL_PERMISSIONS = "permission.list_all",
    GET_PERMISSION = "permission.get",
    ADD_PERMISSION = "permission.add",
    EDIT_PERMISSION = "permission.edit",
    EDIT_MANY_PERMISSIONS = "permission.edit_many",
    CHANGE_STATUS_PERMISSION = "permission.change_status",
    DELETE_PERMISSION = "permission.delete",
    DELETE_MANY_PERMISSIONS = "permission.delete_many",

    // Role Resources
    LIST_ALL_ROLES = "role.list_all",
    GET_ROLE = "role.get",
    ADD_ROLE = "role.add",
    EDIT_ROLE = "role.edit",
    EDIT_MANY_ROLES = "role.edit_many",
    CHANGE_STATUS_ROLE = "role.change_status",
    DELETE_ROLE = "role.delete",
    DELETE_MANY_ROLES = "role.delete_many",

    // User Resources
    LIST_ALL_USERS = "user.list_all",
    GET_USER = "user.get",
    ADD_USER = "user.add",
    EDIT_USER = "user.edit",
    EDIT_MANY_USERS = "user.edit_many",
    CHANGE_STATUS_USER = "user.change_status",

    // Access History Resources
    LIST_ALL_ACCESS_HISTORY = "access_history.list_all",

    // Key Resources
    LIST_ALL_KEYS = "key.list_all",
    GET_KEY = "key.get",
    ADD_KEY = "key.add",
    EXTEND_KEY = "key.extend",
    DELETE_KEY = "key.delete",

    // Workstation Resources
    LIST_ALL_WORKSTATIONS = "workstation.list_all",
    GET_WORKSTATION = "workstation.get",
    ADD_WORKSTATION = "workstation.add",
    EDIT_WORKSTATION = "workstation.edit",
    DELETE_WORKSTATION = "workstation.delete",

    // Device Resources
    LIST_ALL_DEVICES = "device.list_all",
    GET_DEVICE = "device.get",
    TEST_DEVICE_CONNECTION = "device.test_connection",
    ADD_DEVICE = "device.add",
    EDIT_DEVICE = "device.edit",
    CONNECT_DEVICE = "device.connect",
    DISCONNECT_DEVICE = "device.disconnect",
    DELETE_DEVICE = "device.delete",

    // Device Test Index Resources
    LIST_ALL_DEVICE_TEST_INDICES = "device_test_index.list_all",
    GET_DEVICE_TEST_INDEX = "device_test_index.get",
    ADD_DEVICE_TEST_INDEX = "device_test_index.add",
    EDIT_DEVICE_TEST_INDEX = "device_test_index.edit",
    DELETE_DEVICE_TEST_INDEX = "device_test_index.delete",

    // Sample Type Resources
    LIST_ALL_SAMPLE_TYPES = "sample_type.list_all",
    GET_SAMPLE_TYPE = "sample_type.get",
    ADD_SAMPLE_TYPE = "sample_type.add",
    EDIT_SAMPLE_TYPE = "sample_type.edit",
    DELETE_SAMPLE_TYPE = "sample_type.delete",

    // Test Index Resources
    LIST_ALL_TEST_INDICES = "test_index.list_all",
    GET_TEST_INDEX = "test_index.get",
    ADD_TEST_INDEX = "test_index.add",
    EDIT_TEST_INDEX = "test_index.edit",
    DELETE_TEST_INDEX = "test_index.delete",

    // Test Catalogue Resources
    LIST_ALL_TEST_CATALOGUES = "test_catalogue.list_all",
    GET_TEST_CATALOGUE = "test_catalogue.get",
    ADD_TEST_CATALOGUE = "test_catalogue.add",
    EDIT_TEST_CATALOGUE = "test_catalogue.edit",
    DELETE_TEST_CATALOGUE = "test_catalogue.delete",

    // Test List Resources
    LIST_ALL_TEST_LISTS = "test_list.list_all",
    GET_TEST_LIST = "test_list.get",
    ADD_TEST_LIST = "test_list.add",
    EDIT_TEST_LIST = "test_list.edit",
    DELETE_TEST_LIST = "test_list.delete",

    // Test Request Resources
    LIST_ALL_TEST_REQUESTS = "test_request.list_all",
    GET_TEST_REQUEST = "test_request.get",
    ADD_TEST_REQUEST = "test_request.add",
    EDIT_TEST_REQUEST = "test_request.edit",

    // Sample Resources
    EDIT_SAMPLE = "sample.edit",

    // Test Result Resources
    LIST_ALL_TEST_RESULTS = "test_result.list_all",
    GET_TEST_RESULT = "test_result.get",
    ADD_TEST_RESULT = "test_result.add",
    EDIT_TEST_RESULT = "test_result.edit",
}
