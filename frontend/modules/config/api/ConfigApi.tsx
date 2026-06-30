import { api } from '@/modules/admin/api/api';
import { env } from '@/config/env.config';
import {
  SystemConfigData,
  ReportTemplate,
  DEFAULT_CONFIG,
  PermissionCheckResult
} from '../types/config.types';
import {
  getConfigFromLocalStorage,
  saveConfigToLocalStorage,
  checkBackendHealth,
  validateConfig,
  getConfigWithFallback,
  getAccessToken,
  getUserPermissions,
  getUserData
} from '@/modules/config/utils/configUtils';

/**
 * Kiểm tra xem người dùng có quyền quản lý cấu hình hệ thống không
 * @returns Đối tượng chứa thông tin về quyền của người dùng
 */
export const checkSystemConfigPermission = (): PermissionCheckResult => {
  // Kiểm tra xác thực
  if (typeof window === 'undefined') {
    return {
      isAuthenticated: false,
      hasPermission: false,
      grantAll: false,
      userPermissions: null
    };
  }
  
  const accessToken = getAccessToken();
  const isAuthenticated = !!accessToken;

  // Kiểm tra quyền từ localStorage
  // Trường hợp 1: Người dùng có quyền cụ thể MANAGE_SYSTEM_CONFIG
  const userPermissions = getUserPermissions();

  // Trường hợp 2: Admin có grant_all: true
  let grantAll = false;
  try {
    const user = getUserData();
    grantAll = user && user.grant_all === true;
  } catch (error) {
    console.error('Error parsing user from localStorage:', error);
  }

  const hasPermission = (userPermissions && userPermissions.includes('MANAGE_SYSTEM_CONFIG')) || grantAll;

  return {
    isAuthenticated,
    hasPermission,
    grantAll,
    userPermissions
  };
};

/**
 * Fetches the public system configuration from the /config/public endpoint
 * This endpoint does not require authentication and is safe for all users
 *
 * @param forceRefresh Force refresh from server
 * @returns The public system configuration
 */
export const getPublicSystemConfig = async (forceRefresh: boolean = false): Promise<SystemConfigData> => {
  // Kiểm tra xem có cấu hình trong localStorage không
  const localConfig = getConfigFromLocalStorage();

  // Nếu không yêu cầu làm mới và có cấu hình trong localStorage, trả về ngay lập tức
  if (!forceRefresh && localConfig) {
    return localConfig;
  }

  try {
    // Kiểm tra kết nối backend trước khi gọi API
    const isBackendAvailable = await checkBackendHealth();
    if (!isBackendAvailable) {
      console.warn('Backend không khả dụng, sử dụng dữ liệu từ localStorage');
      return getConfigWithFallback(localConfig);
    }

    // Gọi endpoint công khai
    try {
      const publicResponse = await api.get('/config/public', { timeout: 5000 });
      const publicConfig = publicResponse.data;

      // Đảm bảo tất cả các trường cần thiết đều có
      const validatedPublicConfig = validateConfig(publicConfig);

      // Lưu vào localStorage để sử dụng sau này
      saveConfigToLocalStorage(validatedPublicConfig);

      return validatedPublicConfig;
    } catch (serverError: any) {
      console.warn('Lỗi khi gọi endpoint công khai:', serverError.message);
      return getConfigWithFallback(localConfig);
    }
  } catch (error: any) {
    console.warn('Lỗi khi lấy cấu hình hệ thống công khai:', error.message);
    return getConfigWithFallback(localConfig);
  }
};

/**
 * Fetches the current system configuration with priority:
 * 1. Server (which already prioritizes .env over database)
 * 2. localStorage
 * 3. Default values
 *
 * This function requires authentication and proper permissions
 *
 * @param forceRefresh Force refresh from server
 * @returns The current system configuration
 */
export const getSystemConfig = async (forceRefresh: boolean = false): Promise<SystemConfigData> => {
  // Kiểm tra xem có cấu hình trong localStorage không
  const localConfig = getConfigFromLocalStorage();

  // Nếu không yêu cầu làm mới và có cấu hình trong localStorage, trả về ngay lập tức
  if (!forceRefresh && localConfig) {
    return localConfig;
  }

  try {
    // Kiểm tra quyền quản lý cấu hình hệ thống
    const { hasPermission: hasSystemConfigPermission } = checkSystemConfigPermission();

    // Lấy accessToken để sử dụng trong các API call
    const accessToken = getAccessToken();

    // Kiểm tra kết nối backend trước khi gọi API
    const isBackendAvailable = await checkBackendHealth();
    if (!isBackendAvailable) {
      console.warn('Backend không khả dụng, sử dụng dữ liệu từ localStorage');
      return getConfigWithFallback(localConfig);
    }

    // Chỉ gọi endpoint xác thực nếu người dùng có quyền
    if (accessToken && hasSystemConfigPermission) {
      try {
        const headers = { 'Authorization': `Bearer ${accessToken}` };
        const response = await api.get('/config/system', { headers, timeout: 5000 });
        const serverConfig = response.data;

        // Đảm bảo tất cả các trường cần thiết đều có
        const validatedConfig = validateConfig(serverConfig);

        // Lưu vào localStorage để sử dụng sau này
        saveConfigToLocalStorage(validatedConfig);

        return validatedConfig;
      } catch (authError: any) {
        console.warn('Lỗi khi gọi endpoint xác thực:', authError.message);
        // Chuyển sang endpoint công khai
      }
    }

    // Đối với người dùng không có quyền hoặc nếu gọi xác thực thất bại, sử dụng endpoint công khai
    try {
      const publicResponse = await api.get('/config/public', { timeout: 5000 });
      const publicConfig = publicResponse.data;

      // Đảm bảo tất cả các trường cần thiết đều có
      const validatedPublicConfig = validateConfig(publicConfig);

      // Lưu vào localStorage để sử dụng sau này
      saveConfigToLocalStorage(validatedPublicConfig);

      return validatedPublicConfig;
    } catch (publicError: any) {
      console.warn('Lỗi khi gọi endpoint công khai:', publicError.message);
      return getConfigWithFallback(localConfig);
    }
  } catch (error: any) {
    console.warn('Lỗi khi lấy cấu hình hệ thống:', error.message);
    return getConfigWithFallback(localConfig);
  }
};

/**
 * Updates the system configuration
 * @param configData The new configuration data
 * @returns The updated configuration
 */
export const updateSystemConfig = async (configData: SystemConfigData): Promise<SystemConfigData> => {
  try {
    // Ensure all values are properly defined and not null/undefined
    const sanitizedData = validateConfig(configData);

    // Get current config from localStorage
    const localConfig = getConfigFromLocalStorage() || { ...DEFAULT_CONFIG };

    // Check if there are any differences between the new config and localStorage
    const hasChanges = Object.keys(sanitizedData).some(key => {
      const typedKey = key as keyof SystemConfigData;
      // Skip fontSize in the comparison
      if (typedKey === 'fontSize') return false;
      return sanitizedData[typedKey] !== localConfig[typedKey];
    });

    if (hasChanges) {
      // Only update localStorage if there are differences
      const mergedConfig = { ...localConfig, ...sanitizedData };
      saveConfigToLocalStorage(mergedConfig);
    }

    // Kiểm tra quyền quản lý cấu hình hệ thống
    const { hasPermission: hasSystemConfigPermission } = checkSystemConfigPermission();
    // Lấy accessToken để sử dụng trong các API call
    const accessToken = getAccessToken();

    if (!accessToken || !hasSystemConfigPermission) {
      // Return the local config with the changes applied
      return { ...localConfig, ...sanitizedData };
    }

    // Only send update to server if there are changes
    if (hasChanges) {
      // Add authorization header
      const headers = { 'Authorization': `Bearer ${accessToken}` };

      try {
        const response = await api.post('/config/system', sanitizedData, { headers });
        const updatedConfig = validateConfig(response.data);

        // Update localStorage with the server response
        saveConfigToLocalStorage(updatedConfig);

        return updatedConfig;
      } catch (error: any) {
        // If it's a network error, try once more after a short delay
        if (error.message === 'Network Error') {
          // Wait for 1 second
          await new Promise(resolve => setTimeout(resolve, 1000));

          try {
            // Retry the request
            const retryResponse = await api.post('/config/system', sanitizedData, { headers });
            const updatedConfig = validateConfig(retryResponse.data);

            // Update localStorage with the server response
            saveConfigToLocalStorage(updatedConfig);

            return updatedConfig;
          } catch (retryError) {
            console.error('Retry failed:', retryError);
            // If retry fails, still return the local config with changes
            // This ensures the UI is updated even if the server update fails
            return { ...localConfig, ...sanitizedData };
          }
        }

        // For other errors, rethrow
        throw error;
      }
    } else {
      return localConfig;
    }
  } catch (error: any) {
    console.error('Error updating system configuration:', error);
    throw error;
  }
};

/**
 * Uploads a report template file
 * @param file The template file to upload
 * @param templateName The name of the template (default: 'default')
 * @param displayName The display name for the template (default: based on templateName)
 * @param isDefault Whether this template should be set as the default (default: false)
 * @returns Information about the uploaded file
 */
export const uploadReportTemplateWithOptions = async (
  file: File,
  templateName: string = 'default',
  displayName?: string,
  isDefault: boolean = false
): Promise<{
  id: string;
  filename: string;
  displayName: string;
  isDefault: boolean;
  originalFilename: string;
}> => {
  try {
    // Validate file before uploading
    if (!file || file.size === 0) {
      throw new Error('Invalid file: File is empty or undefined');
    }

    // Check file extension
    const allowedExtensions = ['.doc', '.docx', '.pdf', '.xlsx'];
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!allowedExtensions.includes(fileExtension)) {
      throw new Error(`Invalid file type: ${fileExtension}. Only ${allowedExtensions.join(', ')} files are allowed.`);
    }

    // Create FormData
    const formData = new FormData();
    formData.append('file', file);
    formData.append('templateName', templateName);

    // Add display name if provided, otherwise it will use the default on the server
    if (displayName) {
      formData.append('displayName', displayName);
    }

    // Add isDefault flag
    formData.append('isDefault', isDefault.toString());

    // Don't set Content-Type header - let the browser set it with the boundary
    // This is important for multipart/form-data uploads
    // But we need to add the Authorization header if available
    const accessToken = getAccessToken();
    const config = {
      headers: {
        // The browser will automatically set the correct Content-Type with boundary
        ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {})
      },
    };

    const response = await api.post('/config/report-template', formData, config);

    if (!response.data || !response.data.filename) {
      throw new Error('Invalid server response: Missing filename');
    }

    const result = response.data;

    // Update localStorage with the new template info
    const localConfig = getConfigFromLocalStorage();
    if (localConfig) {
      // Initialize reportTemplates array if it doesn't exist
      if (!localConfig.reportTemplates) {
        localConfig.reportTemplates = [];
      }

      // If this is the default template, update all other templates to not be default
      if (isDefault) {
        localConfig.reportTemplates = localConfig.reportTemplates.map(template => ({
          ...template,
          isDefault: false
        }));

        // For backward compatibility, also update reportTemplate
        localConfig.reportTemplate = result.filename;
      }

      // Add the new template
      localConfig.reportTemplates.push({
        id: result.id,
        filename: result.filename,
        displayName: result.displayName,
        isDefault: result.isDefault,
        originalFilename: result.originalFilename,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      saveConfigToLocalStorage(localConfig);
    }

    return result;
  } catch (error: any) {
    console.error(`Error uploading report template:`, error);
    throw error;
  }
};

/**
 * Uploads a report template file (for backward compatibility)
 * @param file The template file to upload
 * @returns Information about the uploaded file
 */
export const uploadReportTemplate = async (file: File): Promise<{
  filename: string;
  filePath: string;
  originalFilename: string;
  id: string; // Thêm ID để có thể đặt làm mặc định sau khi tải lên
}> => {
  try {
    // Không tự động đặt mẫu mới làm mặc định
    const result = await uploadReportTemplateWithOptions(
      file,
      'default',
      file.name, // Sử dụng tên file làm displayName
      false // Đặt là false để không tự động làm mặc định
    );

    // Cập nhật trong localStorage nhưng không đặt làm mặc định
    const localConfig = getConfigFromLocalStorage();
    if (localConfig) {
      // Không tự động cập nhật reportTemplate
      // localConfig.reportTemplate = result.filename;

      // Không thay đổi trạng thái mặc định của các mẫu
      // Chỉ thêm mẫu mới vào danh sách

      saveConfigToLocalStorage(localConfig);
    }

    // Return các trường cần thiết, bao gồm cả ID
    return {
      filename: result.filename,
      filePath: result.filename, // For backward compatibility
      originalFilename: result.originalFilename,
      id: result.id // Thêm ID để có thể sử dụng sau khi tải lên
    };
  } catch (error: any) {
    console.error('Error uploading report template:', error);
    throw error;
  }
};

// Note: We've consolidated all download functionality into the downloadReportTemplate function
// to avoid issues with multiple downloads and tabs opening

/**
 * Downloads a report template file by filename (for backward compatibility)
 * @param fileName The name of the file to download
 */
export const downloadReportTemplate = (fileName: string): void => {
  if (!fileName) {
    console.error('No filename provided for download');
    return;
  }

  try {
    // Use only the POST method to avoid multiple downloads
    // The POST method is more reliable as it can handle special characters in filenames better
    const baseUrl = env.apiBaseUrl || '';
    const downloadUrl = `${baseUrl}/downloads/templates`;

    // Create a hidden form and submit it to trigger the download
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = downloadUrl;
    form.target = '_blank'; // Open in new tab
    form.enctype = 'application/x-www-form-urlencoded'; // Ensure proper encoding

    // Add the file type input - use ASCII name to avoid encoding issues
    const typeInput = document.createElement('input');
    typeInput.type = 'hidden';
    typeInput.name = 'loai'; // Use ASCII name to avoid encoding issues
    typeInput.value = 'templates';
    form.appendChild(typeInput);

    // Add the file name input
    const fileNameInput = document.createElement('input');
    fileNameInput.type = 'hidden';
    fileNameInput.name = 'file_name';
    fileNameInput.value = fileName;
    form.appendChild(fileNameInput);

    // Add the form to the document and submit it
    document.body.appendChild(form);
    form.submit();

    // Remove the form after submission
    setTimeout(() => {
      if (document.body.contains(form)) {
        document.body.removeChild(form);
      }
    }, 1000);

  } catch (error) {
    console.error('Error in downloadReportTemplate:', error);

    // If the POST method fails, show an error message
    // We won't try the GET method to avoid multiple downloads

    // You could add a notification here if needed
  }
};

/**
 * Gets all available report templates
 * @returns An array of report templates
 */
export const getReportTemplates = async (): Promise<ReportTemplate[]> => {
  try {
    // Kiểm tra xem người dùng có được xác thực không
    const accessToken = getAccessToken();
    if (!accessToken) {
      // Nếu không có accessToken, trả về mảng rỗng hoặc dữ liệu từ localStorage nếu có
      const localConfig = getConfigFromLocalStorage();
      return (localConfig && localConfig.reportTemplates) ? localConfig.reportTemplates : [];
    }

    // Kiểm tra kết nối backend trước khi gọi API
    const isBackendAvailable = await checkBackendHealth();
    if (!isBackendAvailable) {
      console.warn('Backend không khả dụng, sử dụng dữ liệu từ localStorage');
      const localConfig = getConfigFromLocalStorage();
      return (localConfig && localConfig.reportTemplates) ? localConfig.reportTemplates : [];
    }

    // Thêm header xác thực
    const headers = { 'Authorization': `Bearer ${accessToken}` };

    try {
      const response = await api.get('/config/report-templates', { headers, timeout: 5000 });

      // Cập nhật localStorage với các mẫu báo cáo
      const localConfig = getConfigFromLocalStorage();
      if (localConfig) {
        localConfig.reportTemplates = response.data;
        saveConfigToLocalStorage(localConfig);
      }

      return response.data;
    } catch (apiError: any) {
      console.warn('Lỗi khi lấy mẫu báo cáo từ API:', apiError.message);

      // Thử lấy mẫu từ localStorage làm dự phòng
      const localConfig = getConfigFromLocalStorage();
      return (localConfig && localConfig.reportTemplates) ? localConfig.reportTemplates : [];
    }
  } catch (error: any) {
    console.warn('Lỗi khi lấy mẫu báo cáo:', error.message);

    // Thử lấy mẫu từ localStorage làm dự phòng
    const localConfig = getConfigFromLocalStorage();
    return (localConfig && localConfig.reportTemplates) ? localConfig.reportTemplates : [];
  }
};

/**
 * Sets a report template as the default
 * @param id The ID of the template to set as default
 * @returns The updated array of report templates
 */
export const setDefaultReportTemplate = async (id: string): Promise<ReportTemplate[]> => {
  try {
    // Check if user is authenticated
    const accessToken = getAccessToken();
    if (!accessToken) {
      throw new Error('User is not authenticated');
    }

    // Add authorization header
    const headers = { 'Authorization': `Bearer ${accessToken}` };

    const response = await api.post(`/config/report-templates/${id}/default`, {}, { headers });

    // Update localStorage with the updated templates
    const localConfig = getConfigFromLocalStorage();
    if (localConfig) {
      localConfig.reportTemplates = response.data;

      // Find the new default template and update reportTemplate for backward compatibility
      const defaultTemplate = response.data.find((template: ReportTemplate) => template.isDefault);
      if (defaultTemplate) {
        localConfig.reportTemplate = defaultTemplate.filename;
      }

      saveConfigToLocalStorage(localConfig);
    }

    return response.data;
  } catch (error: any) {
    console.error('Error setting default report template:', error);
    throw error;
  }
};

/**
 * Deletes a report template
 * @param id The ID of the template to delete
 */
export const deleteReportTemplate = async (id: string): Promise<void> => {
  try {
    // Check if user is authenticated
    const accessToken = getAccessToken();
    if (!accessToken) {
      throw new Error('User is not authenticated');
    }

    // Add authorization header
    const headers = { 'Authorization': `Bearer ${accessToken}` };

    try {
      // Thêm timeout để tránh lỗi mạng
      await api.delete(`/config/report-templates/${id}`, {
        headers,
        timeout: 10000 // 10 giây timeout
      });

      // Update localStorage by removing the deleted template
      const localConfig = getConfigFromLocalStorage();
      if (localConfig && localConfig.reportTemplates) {
        localConfig.reportTemplates = localConfig.reportTemplates.filter(
          (template: ReportTemplate) => template.id !== id
        );
        saveConfigToLocalStorage(localConfig);
      }
    } catch (apiError: any) {
      console.error('API error deleting report template:', apiError);

      // Kiểm tra nếu lỗi là do mẫu mặc định
      if (apiError.response?.data?.error?.includes('default template')) {
        throw apiError;
      }

      // Nếu là lỗi mạng, thử lại một lần nữa
      if (apiError.message === 'Network Error' || apiError.code === 'ECONNABORTED') {
        // Đợi 1 giây
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Thử lại
        await api.delete(`/config/report-templates/${id}`, { headers });

        // Cập nhật localStorage
        const localConfig = getConfigFromLocalStorage();
        if (localConfig && localConfig.reportTemplates) {
          localConfig.reportTemplates = localConfig.reportTemplates.filter(
            (template: ReportTemplate) => template.id !== id
          );
          saveConfigToLocalStorage(localConfig);
        }
      } else {
        // Nếu không phải lỗi mạng, ném lỗi để xử lý ở phía gọi hàm
        throw apiError;
      }
    }
  } catch (error: any) {
    console.error('Error deleting report template:', error);
    throw error;
  }
};

// Circular dependencies have been resolved by moving types to a separate file

