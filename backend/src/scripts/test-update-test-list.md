// Test API for updating test list with add/remove test indices functionality

/**
 * Test case 1: Thêm test indices mới
 * PUT /test-lists/:id
 * Body: {
 *   "test_indices": [
 *     {
 *       "test_index_id": "67509823f123456789012345", 
 *       "unit": "g/dL",
 *       "order": 1,
 *       "range_age": "adult",
 *       "ranges": {
 *         "male": "13.5-17.5",
 *         "female": "12.0-15.5"
 *       }
 *     },
 *     {
 *       "test_index_id": "67509823f123456789012346",
 *       "unit": "%", 
 *       "order": 2,
 *       "range_age": "adult",
 *       "ranges": {
 *         "male": "40-50",
 *         "female": "36-46"
 *       }
 *     }
 *   ]
 * }
 */

/**
 * Test case 2: Xóa tất cả test indices 
 * PUT /test-lists/:id
 * Body: {
 *   "test_indices": []
 * }
 */

/**
 * Test case 3: Thay thế test indices hoàn toàn
 * PUT /test-lists/:id
 * Body: {
 *   "test_list_name": "Xét nghiệm mới",
 *   "test_indices": [
 *     {
 *       "test_index_id": "67509823f123456789012347",
 *       "unit": "mg/dL",
 *       "order": 1,
 *       "range_age": "pediatric",
 *       "ranges": {
 *         "male": "70-100",
 *         "female": "70-100"
 *       }
 *     }
 *   ]
 * }
 */

/**
 * Test case 4: Thêm test index giống nhau với range_age khác nhau
 * PUT /test-lists/:id
 * Body: {
 *   "test_indices": [
 *     {
 *       "test_index_id": "67509823f123456789012345", 
 *       "unit": "g/dL",
 *       "order": 1,
 *       "range_age": "adult",
 *       "ranges": {
 *         "male": "13.5-17.5",
 *         "female": "12.0-15.5"
 *       }
 *     },
 *     {
 *       "test_index_id": "67509823f123456789012345", // Cùng test_index_id
 *       "unit": "g/dL",
 *       "order": 2,
 *       "range_age": "pediatric", // Nhưng khác range_age
 *       "ranges": {
 *         "male": "11.0-14.0",
 *         "female": "10.5-13.5"
 *       }
 *     },
 *     {
 *       "test_index_id": "67509823f123456789012345", // Cùng test_index_id
 *       "unit": "g/dL",
 *       "order": 3,
 *       "range_age": "geriatric", // Khác range_age nữa
 *       "ranges": {
 *         "male": "12.0-16.0",
 *         "female": "11.0-14.5"
 *       }
 *     }
 *   ]
 * }
 * 
 * Expected: Success - Cho phép cùng test_index_id với range_age khác nhau
 */

/**
 * Test case 5: Lỗi khi có test_index_id và range_age trùng lặp
 * PUT /test-lists/:id
 * Body: {
 *   "test_indices": [
 *     {
 *       "test_index_id": "67509823f123456789012345", 
 *       "unit": "g/dL",
 *       "order": 1,
 *       "range_age": "adult",
 *       "ranges": {
 *         "male": "13.5-17.5",
 *         "female": "12.0-15.5"
 *       }
 *     },
 *     {
 *       "test_index_id": "67509823f123456789012345", // Cùng test_index_id
 *       "unit": "g/dL",
 *       "order": 2,
 *       "range_age": "adult", // Và cùng range_age - Sẽ lỗi
 *       "ranges": {
 *         "male": "13.5-17.5",
 *         "female": "12.0-15.5"
 *       }
 *     }
 *   ]
 * }
 * 
 * Expected: Error - "Chỉ số xét nghiệm [tên] đã tồn tại với cùng độ tuổi adult"
 */

/**
 * Test case 6: Validation - Invalid test_index_id
 * PUT /test-lists/:id
 * Body: {
 *   "test_indices": [
 *     {
 *       "test_index_id": "invalid_id",
 *       "unit": "g/dL",
 *       "order": 1
 *     }
 *   ]
 * }
 * Expected: NotFoundError
 */

export {};
