import redactLogData from "../../../utils/redact-logs";
import { SpecialMessages } from "../../../enums/special-messages.enum";

describe("redactLogData", () => {
    it("redacts sensitive keys case-insensitively in nested objects and arrays", () => {
        expect(
            redactLogData({
                password: "plain",
                RefreshToken: "refresh",
                nested: {
                    Authorization: "Bearer token",
                    list: [{ apiKey: "api-key" }, { safe: "value" }],
                },
            })
        ).toEqual({
            password: SpecialMessages.Redacted,
            RefreshToken: SpecialMessages.Redacted,
            nested: {
                Authorization: SpecialMessages.Redacted,
                list: [
                    { apiKey: SpecialMessages.Redacted },
                    { safe: "value" },
                ],
            },
        });
    });
});
