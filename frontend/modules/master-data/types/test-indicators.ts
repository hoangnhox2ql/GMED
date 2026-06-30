export interface NormalValues {
    man: string;
    woman: string;
    baby: string;
}

export interface NormalValuesParsed {
    man: { lower: string; upper: string };
    woman: { lower: string; upper: string };
    baby: { lower: string; upper: string };
}

export interface TestIndex {
    _id: string;
    test_index_code: string;
    index_name: string;
    alias: string;
    unit: string;
    limit: number;
    value_type: number;
    normal_values: NormalValues;
    normal_values_parsed?: NormalValuesParsed;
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
