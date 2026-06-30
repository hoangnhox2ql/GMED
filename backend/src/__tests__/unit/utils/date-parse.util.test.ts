import { parseStrictDate } from "../../../modules/system-management/utils/date-parse.util";

describe("parseStrictDate", () => {
    const ymd = (d: Date) => [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];

    it("returns undefined for empty-ish values", () => {
        expect(parseStrictDate(undefined)).toBeUndefined();
        expect(parseStrictDate(null)).toBeUndefined();
        expect(parseStrictDate("")).toBeUndefined();
        expect(parseStrictDate("   ")).toBeUndefined();
    });

    it("accepts a YYYY-MM-DD date string", () => {
        expect(ymd(parseStrictDate("1990-05-20")!)).toEqual([1990, 5, 20]);
    });

    it("accepts a DD/MM/YYYY date string", () => {
        expect(ymd(parseStrictDate("20/05/1990")!)).toEqual([1990, 5, 20]);
    });

    // Regression (account-management update): the API serializes a stored dob
    // Date to a full ISO datetime; editing a user round-trips that value back and
    // it must validate instead of failing with "Ngay sinh khong hop le".
    it("accepts a full ISO-8601 datetime (the shape the API emits)", () => {
        expect(ymd(parseStrictDate("1980-01-01T00:00:00.000Z")!)).toEqual([1980, 1, 1]);
    });

    it("takes the calendar-date prefix from an ISO datetime (no day shift)", () => {
        expect(ymd(parseStrictDate("2000-12-31T23:59:59.999Z")!)).toEqual([2000, 12, 31]);
    });

    it("accepts a native Date instance unchanged", () => {
        const input = new Date(Date.UTC(1975, 2, 3));
        expect(parseStrictDate(input)).toBe(input);
    });

    it("rejects an invalid Date instance", () => {
        expect(() => parseStrictDate(new Date("nope"))).toThrow("Ngay sinh khong hop le");
    });

    it("rejects an ISO datetime whose calendar date is impossible", () => {
        expect(() => parseStrictDate("1980-13-40T00:00:00.000Z")).toThrow("Ngay sinh khong hop le");
    });

    it("rejects an out-of-range YYYY-MM-DD (strict calendar check)", () => {
        expect(() => parseStrictDate("2021-02-29")).toThrow("Ngay sinh khong hop le");
    });

    it("rejects free-form / wrong-order strings", () => {
        expect(() => parseStrictDate("not-a-date")).toThrow("Ngay sinh khong hop le");
        expect(() => parseStrictDate("05-20-1990")).toThrow("Ngay sinh khong hop le");
    });

    it("rejects non-string, non-Date values", () => {
        expect(() => parseStrictDate(12345)).toThrow("Ngay sinh khong hop le");
    });
});
