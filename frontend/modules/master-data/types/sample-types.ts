export interface SampleType {
    _id: string;
    sample_type_code: string;
    type_name: string;
    storage_conditions: string;
    status?: string;
    createdBy: string | null;
    updatedBy: string | null;
    createdAt: string;
    updatedAt: string;
    __v: number;
}

export interface FormData {
    sample_type_code: string;
    type_name: string;
    storage_conditions: string;
} 