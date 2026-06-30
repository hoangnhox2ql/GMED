import { IDetailUser } from "../modules/system-management/interfaces/user.interface";

export interface UserDataType {
    userId: string;
    username: string;
    detail_user?: IDetailUser;
    roles: string[];
    grant_all?: boolean;
    permissions?: Set<string>;
    password_reset_required?: boolean;
}

export interface KeyDataType {
    _id: string;
    key_value?: string;
    key_hash?: string;
    key_prefix?: string;
    key_suffix?: string;
    exp: number;
    status: number;
    assigned_workstation?: string;
    end_at?: Date; // Thêm thuộc tính end_at (có thể là undefined)
}

export interface HisDataType {
    client_id: string;
}

declare module "express-serve-static-core" {
    export interface Request {
        userData: UserDataType;
        keyData: KeyDataType;
        hisData?: HisDataType;
        functionName: string;
        errorMessage?: string;
        requestId?: string;
        rawBody?: Buffer;
    }
}
