import { createHash } from "crypto";

const KEY_PREFIX_LENGTH = 8;
const KEY_SUFFIX_LENGTH = 4;

export const normalizeKeyValue = (keyValue: string) =>
    keyValue.trim().toLowerCase();

export const hashKeyValue = (keyValue: string) =>
    createHash("sha256").update(normalizeKeyValue(keyValue)).digest("hex");

export const maskKeyValue = (keyValue: string) => {
    const normalized = normalizeKeyValue(keyValue);
    const prefix = normalized.slice(0, KEY_PREFIX_LENGTH);
    const suffix = normalized.slice(-KEY_SUFFIX_LENGTH);
    return `${prefix}...${suffix}`;
};

export const maskKeyParts = (
    prefix?: string,
    suffix?: string,
    fallbackKeyValue?: string
) => {
    if (prefix && suffix) {
        return `${prefix}...${suffix}`;
    }

    if (fallbackKeyValue?.includes("...")) {
        return fallbackKeyValue.split("#")[0];
    }

    if (fallbackKeyValue) {
        return maskKeyValue(fallbackKeyValue);
    }

    return undefined;
};

export const buildKeyPersistenceFields = (keyValue: string) => {
    const normalized = normalizeKeyValue(keyValue);
    const key_prefix = normalized.slice(0, KEY_PREFIX_LENGTH);
    const key_suffix = normalized.slice(-KEY_SUFFIX_LENGTH);
    const key_hash = hashKeyValue(normalized);

    return {
        key_hash,
        key_prefix,
        key_suffix,
        key_value: `${maskKeyParts(key_prefix, key_suffix)}#${key_hash.slice(
            0,
            8
        )}`,
    };
};
