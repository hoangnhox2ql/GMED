import { ITestCatalogue } from "../interfaces/test-catalogue.interface";
import { TestCatalogueModel } from "../models/test-catalogue.model";
import { BaseRepository } from "../../../repositories/base.repository";

export class TestCatalogueRepository extends BaseRepository<ITestCatalogue> {
    constructor() {
        super(TestCatalogueModel);
    }

    findTestCatalogueByName(test_catalogue_name: string) {
        return TestCatalogueModel.findOne({ test_catalogue_name });
    }
}
