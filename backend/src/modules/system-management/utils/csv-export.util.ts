export type CsvField<T> = {
    label: string;
    value: keyof T & string;
};

export type CsvChunkWriter = (chunk: string) => void;

export const MAX_CSV_EXPORT_ROWS = 50_000;
const CSV_FORMULA_PATTERN = /^[\s]*[=+\-@\t\r]/;

const neutralizeCsvFormula = (value: string) => {
    return CSV_FORMULA_PATTERN.test(value) ? `'${value}` : value;
};

const stringifyCsvValue = (value: unknown): string => {
    if (value === undefined || value === null) {
        return "";
    }

    const text = neutralizeCsvFormula(String(value));
    if (/[",\r\n]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
    }

    return text;
};

export const writeCsvRows = async <T extends Record<string, unknown>>(
    fields: CsvField<T>[],
    rows: AsyncIterable<T> | Iterable<T>,
    writer?: CsvChunkWriter
): Promise<string | void> => {
    const chunks: string[] = [];
    const write = (chunk: string) => {
        if (writer) {
            writer(chunk);
        } else {
            chunks.push(chunk);
        }
    };

    write(fields.map((field) => stringifyCsvValue(field.label)).join(","));

    for await (const row of rows) {
        write("\n");
        write(fields.map((field) => stringifyCsvValue(row[field.value])).join(","));
    }

    if (!writer) {
        return chunks.join("");
    }
};
