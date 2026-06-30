import { hashRefreshToken } from "../../../utils/refresh-token";

describe("hashRefreshToken", () => {
    it("produces a 64-character hex SHA-256 digest", () => {
        const hash = hashRefreshToken("some.refresh.token");
        expect(hash).toMatch(/^[0-9a-f]{64}$/);
    });

    it("is deterministic for the same input", () => {
        expect(hashRefreshToken("token-a")).toBe(hashRefreshToken("token-a"));
    });

    it("produces different digests for different inputs", () => {
        expect(hashRefreshToken("token-a")).not.toBe(hashRefreshToken("token-b"));
    });

    it("matches the known SHA-256 vector for 'abc'", () => {
        expect(hashRefreshToken("abc")).toBe(
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    });
});
