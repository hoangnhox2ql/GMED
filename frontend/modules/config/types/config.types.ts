/**
 * Interface for report template information
 */
export interface ReportTemplate {
  id: string;
  filename: string;
  displayName: string;
  isDefault?: boolean;
  createdAt?: string;
  updatedAt?: string;
  originalFilename?: string; // Tên file gốc khi upload
}

/**
 * Interface for system configuration data
 */
export interface SystemConfigData {
  fontSize?: number;
  categoryPrefix?: string;
  keyExpiration?: number;
  hisEndpoint?: string;
  reportTemplate?: string | null; // Kept for backward compatibility
  reportTemplates?: ReportTemplate[]; // Array of report templates
}

/**
 * Default configuration values
 */
export const DEFAULT_CONFIG: SystemConfigData = {
  fontSize: 14,
  categoryPrefix: 'CAT',
  keyExpiration: 30,
  hisEndpoint: '#',
  reportTemplate: null
};

/**
 * Interface for permission check result
 */
export interface PermissionCheckResult {
  isAuthenticated: boolean;
  hasPermission: boolean;
  grantAll: boolean;
  userPermissions: string[] | null;
}
