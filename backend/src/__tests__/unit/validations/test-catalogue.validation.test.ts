import { CreateTestCatalogueSchema } from "../../../modules/category-management/validations/test-catalogue.validation";

describe("CreateTestCatalogueSchema.test_catalogue_code", () => {
    const code = (input: unknown) =>
        CreateTestCatalogueSchema.parse(input).test_catalogue_code;

    // Regression: the create form sends test_catalogue_code:"" with the hint
    // "để trống để hệ thống tự sinh mã". An empty/whitespace/absent code must
    // coerce to undefined so the model's sequence plugin auto-generates it,
    // instead of failing with "Ma danh muc dich vu khong duoc de trong".
    it("coerces an empty-string code to undefined (auto-generate)", () => {
        expect(code({ test_catalogue_name: "X", test_catalogue_code: "" })).toBeUndefined();
    });

    it("coerces a whitespace-only code to undefined", () => {
        expect(code({ test_catalogue_name: "X", test_catalogue_code: "   " })).toBeUndefined();
    });

    it("treats an absent code as undefined", () => {
        expect(code({ test_catalogue_name: "X" })).toBeUndefined();
    });

    it("keeps and trims a provided code", () => {
        expect(code({ test_catalogue_name: "X", test_catalogue_code: "  ABC  " })).toBe("ABC");
    });

    it("rejects a code longer than 50 chars", () => {
        const result = CreateTestCatalogueSchema.safeParse({
            test_catalogue_name: "X",
            test_catalogue_code: "A".repeat(51),
        });
        expect(result.success).toBe(false);
    });

    it("still requires test_catalogue_name", () => {
        expect(CreateTestCatalogueSchema.safeParse({}).success).toBe(false);
        expect(
            CreateTestCatalogueSchema.safeParse({ test_catalogue_name: "   " }).success
        ).toBe(false);
    });
});
