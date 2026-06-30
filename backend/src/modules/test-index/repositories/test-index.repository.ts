import { ITestIndex } from "../interfaces/test-index.interface";
import { TestIndexModel } from "../models/test-index.model";
import { BaseRepository } from "../../../repositories/base.repository";

export class TestIndexRepository extends BaseRepository<ITestIndex> {
    constructor() {
        super(TestIndexModel);
    }

    findTestIndexByCode(test_index_code: string) {
        return TestIndexModel.findOne({ test_index_code });
    }
}
