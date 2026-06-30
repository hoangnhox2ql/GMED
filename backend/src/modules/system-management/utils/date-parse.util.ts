const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T/;
const VN_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

const buildStrictDate = (year: number, month: number, day: number) => {
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        throw new Error("Ngay sinh khong hop le");
    }

    return date;
};

export const parseStrictDate = (value: unknown): Date | undefined => {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }

    if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) {
            throw new Error("Ngay sinh khong hop le");
        }
        return value;
    }

    if (typeof value !== "string") {
        throw new Error("Ngay sinh khong hop le");
    }

    const trimmed = value.trim();
    if (!trimmed) {
        return undefined;
    }

    const isoMatch = ISO_DATE_PATTERN.exec(trimmed);
    if (isoMatch) {
        return buildStrictDate(
            Number(isoMatch[1]),
            Number(isoMatch[2]),
            Number(isoMatch[3])
        );
    }

    // Full ISO-8601 datetime (e.g. "1980-01-01T00:00:00.000Z") — the shape the
    // API serializes a stored dob Date to. Accept it so a value round-tripped
    // from the API (e.g. editing a user without changing the date) validates.
    // dob is a calendar date: take the literal yyyy-mm-dd prefix (timezone-stable)
    // but require the whole string to parse as a real date.
    const isoDateTimeMatch = ISO_DATETIME_PATTERN.exec(trimmed);
    if (isoDateTimeMatch) {
        if (Number.isNaN(new Date(trimmed).getTime())) {
            throw new Error("Ngay sinh khong hop le");
        }
        return buildStrictDate(
            Number(isoDateTimeMatch[1]),
            Number(isoDateTimeMatch[2]),
            Number(isoDateTimeMatch[3])
        );
    }

    const vnMatch = VN_DATE_PATTERN.exec(trimmed);
    if (vnMatch) {
        return buildStrictDate(
            Number(vnMatch[3]),
            Number(vnMatch[2]),
            Number(vnMatch[1])
        );
    }

    throw new Error("Ngay sinh khong hop le");
};
