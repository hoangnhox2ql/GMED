import { Types } from "mongoose";

import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { TestListRepository } from "../../../modules/category-management/repositories/test-list.repository";
import { TestRequestModel } from "../../../modules/test-request-management/models/test-request.model";
import { TestRequestRepository } from "../../../modules/test-request-management/repositories/test-request.repository";

describe("category-management repositories", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("finds test lists by test_list_name", () => {
        const findOneSpy = jest
            .spyOn(TestListModel, "findOne")
            .mockReturnValue({} as any);
        const repository = new TestListRepository();

        repository.findTestListByName("Glucose");

        expect(findOneSpy).toHaveBeenCalledWith({
            test_list_name: "Glucose",
        });
    });

    it("checks catalogue usage with an ObjectId query", () => {
        const existsSpy = jest
            .spyOn(TestListModel, "exists")
            .mockReturnValue({} as any);
        const repository = new TestListRepository();
        const catalogueId = new Types.ObjectId().toString();

        repository.existsByCatalogueId(catalogueId);

        expect(existsSpy).toHaveBeenCalledWith({
            test_catalogue: new Types.ObjectId(catalogueId),
        });
    });

    it("checks test request usage with an ObjectId query", () => {
        const existsSpy = jest
            .spyOn(TestRequestModel, "exists")
            .mockReturnValue({} as any);
        const repository = new TestRequestRepository();
        const testListId = new Types.ObjectId().toString();

        repository.existsByTestListId(testListId);

        expect(existsSpy).toHaveBeenCalledWith({
            "test_lists.test_list": new Types.ObjectId(testListId),
        });
    });
});
