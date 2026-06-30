import BadRequestError from "../../../errors/bad-request.error";

export const DEFAULT_SYSTEM_MANAGEMENT_PAGE = 1;
export const DEFAULT_SYSTEM_MANAGEMENT_LIMIT = 50;
export const MAX_SYSTEM_MANAGEMENT_LIMIT = 100;

export type PaginationInput = {
    page?: number;
    limit?: number;
};

export const withSystemManagementPagination = <T extends PaginationInput>(
    query: T
): T & { page: number; limit: number } => ({
    ...query,
    page: query.page ?? DEFAULT_SYSTEM_MANAGEMENT_PAGE,
    limit: query.limit ?? DEFAULT_SYSTEM_MANAGEMENT_LIMIT,
});

export const buildAllowedSortQuery = (
    sort: string[] | undefined,
    allowedFields: readonly string[],
    defaultSort: Record<string, 1 | -1> = { created_at: -1, _id: -1 }
) => {
    if (!sort || sort.length === 0) {
        return defaultSort;
    }

    const allowedFieldSet = new Set(allowedFields);
    const sortOptions: Record<string, 1 | -1> = {};

    for (const field of sort) {
        const normalizedField = field.startsWith("-")
            ? field.substring(1)
            : field;

        if (!/^[a-zA-Z0-9_.]+$/.test(normalizedField)) {
            throw new BadRequestError(`Truong sap xep khong hop le: ${normalizedField}`);
        }

        if (!allowedFieldSet.has(normalizedField)) {
            throw new BadRequestError(`Truong sap xep khong duoc ho tro: ${normalizedField}`);
        }

        sortOptions[normalizedField] = field.startsWith("-") ? -1 : 1;
    }

    return Object.keys(sortOptions).length > 0 ? sortOptions : defaultSort;
};
