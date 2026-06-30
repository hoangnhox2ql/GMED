import { Types } from "mongoose";

export interface ISystemConfig {
    key: string;
    value: string;
    created_at?: Date;
    created_by?: Types.ObjectId;
    updated_at?: Date;
    updated_by?: Types.ObjectId;
}

export interface IReportTemplate {
    id: string;
    filename: string;
    displayName: string;
    isDefault?: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export interface ISystemConfigDTO {
    fontSize?: number;
    categoryPrefix?: string;
    keyExpiration?: number;
    hisEndpoint?: string;
    reportTemplate?: string | null; // Kept for backward compatibility
    reportTemplates?: IReportTemplate[]; // Array of report templates
}
