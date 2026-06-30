import { NormalValuesParsed } from './test-indicators';

export interface FormData {
    _id?: string;
    test_index_code: string;
    index_name: string;
    alias: string;
}

export interface FormErrors {
    test_index_code?: string;
    index_name?: string;
    alias?: string;
}

export type FormDataKey = Exclude<keyof FormData, '_id'>;
