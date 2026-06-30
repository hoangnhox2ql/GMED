const buildTextSearchQuery = (search?: string) => {
    const sanitizedTerms = (search ?? "")
        .trim()
        .split(/\s+/)
        .map((term) => term.replace(/["\\]/g, " ").trim())
        .filter(Boolean);

    return sanitizedTerms.map((term) => `"${term}"`).join(" ");
};

export const buildSystemManagementTextSearchFilter = (
    search?: string,
    exactMatchFields: Record<string, unknown> = {}
): Record<string, unknown> => {
    const filter: Record<string, unknown> = {};
    const textSearchQuery = buildTextSearchQuery(search);

    if (textSearchQuery) {
        filter.$text = { $search: textSearchQuery };
    }

    Object.entries(exactMatchFields).forEach(([field, value]) => {
        if (Array.isArray(value) && value.length > 0) {
            filter[field] = { $in: value };
        } else if (value !== undefined && value !== null) {
            filter[field] = value;
        }
    });

    return filter;
};

export const buildSystemManagementTextSearchSort = (
    search?: string,
    explicitSort?: Record<string, 1 | -1>
) => {
    if (explicitSort) {
        return explicitSort;
    }

    return buildTextSearchQuery(search)
        ? ({ score: { $meta: "textScore" }, created_at: -1 } as any)
        : undefined;
};
