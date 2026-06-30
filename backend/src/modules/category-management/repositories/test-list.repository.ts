import { FilterQuery, Types } from "mongoose";
import { ITestList } from "../interfaces/test-list.interface";
import { TestListModel } from "../models/test-list.model";
import { BaseRepository } from "../../../repositories/base.repository";
import { ISampleType } from "../../sample-management/interfaces/sample-type.interface";
import { ITestCatalogue } from "../interfaces/test-catalogue.interface";

export class TestListRepository extends BaseRepository<ITestList> {
    constructor() {
        super(TestListModel);
    }

    findAll(
        filter?: FilterQuery<ITestList>,
        sort?: Record<string, 1 | -1>,
        page?: number,
        limit?: number
    ) {
        return super
            .findAll(filter, sort, page, limit)
            .populate({
                path: "sample_type",
                select: "type_name",
            })
            .populate({
                path: "test_catalogue",
                select: "test_catalogue_name",
            });
    }

    findByCodes(codes: string[]) {
        return TestListModel.find({ test_list_code: { $in: codes } });
    }

    findTestListByName(test_list_name: string) {
        return TestListModel.findOne({ test_list_name });
    }

    findTestListByCode(test_list_code: string) {
        return TestListModel.findOne({ test_list_code });
    }

    findExtendedTestListById(id: string) {
        const query = super.findById(id);

        return query
            .populate<{ sample_type: ISampleType }>("sample_type")
            .populate<{ test_catalogue: ITestCatalogue[] }>("test_catalogue");
    }

    findManyExtendedTestListById(ids: string[]) {
        const query = super.findByIds(ids);

        return query;
    }

    // Tìm tất cả test_list con (test_list mà có test_list_parent trỏ đến các ID đã cho)
    findChildren(parentIds: string[]) {
        return TestListModel.find({
            test_list_parent: {
                $in: parentIds.map((id) => new Types.ObjectId(id)),
            },
        });
    }

    findBySampleType(sampleTypeId: string) {
        return TestListModel.findOne({
            sample_type: new Types.ObjectId(sampleTypeId),
        });
    }

    existsByCatalogueId(catalogueId: string) {
        return TestListModel.exists({
            test_catalogue: new Types.ObjectId(catalogueId),
        });
    }
}
