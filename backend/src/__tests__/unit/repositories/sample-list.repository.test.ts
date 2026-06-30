import { TestRequestRepository } from "../../../modules/test-request-management/repositories/test-request.repository";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";

describe("TestRequestRepository sample list queries", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("escapes user regex filters in findSamplesByStatus", () => {
        const aggregateSpy = jest
            .spyOn(TestRequestModel, "aggregate")
            .mockReturnValue({} as any);

        const repository = new TestRequestRepository();
        repository.findSamplesByStatus({
            search: "SMP.*",
            patient_code: "PAT+",
            sample_code: "100?",
        });

        const pipeline = aggregateSpy.mock.calls[0][0] as any[];
        const serializedPipeline = JSON.stringify(pipeline);

        expect(serializedPipeline).toContain("SMP\\\\.\\\\*");
        expect(serializedPipeline).toContain("PAT\\\\+");
        expect(serializedPipeline).toContain("100\\\\?");
    });
});
