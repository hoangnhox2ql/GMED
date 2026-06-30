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

export interface LazyParams {
    first: number;
    rows: number;
    page: number;
    sortField: string | undefined;
    sortOrder: number | undefined;
    filters: {
        global?: {
            value: string | null;
            matchMode: string;
        };
        [key: string]: any;
    };
}

export interface FormData {
    sample_type_code: string;
    type_name: string;
    storage_conditions: string;
}

export interface SampleTypeFormErrors {
    sample_type_code?: string;
    type_name?: string;
    storage_conditions?: string;
}

export interface SampleTypeFormProps {
    visible: boolean;
    onHide: () => void;
    onSubmit: () => void;
    formData: FormData;
    formErrors: SampleTypeFormErrors;
    onInputChange: (field: keyof FormData, value: string) => void;
    editMode: boolean;
}
