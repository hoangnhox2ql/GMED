import { ISampleType } from "../interfaces/sample-type.interface";
import { SampleTypeModel } from "../models/sample-type.model";
import { BaseRepository } from "../../../repositories/base.repository";

export class SampleTypeRepository extends BaseRepository<ISampleType> {
    constructor() {
        super(SampleTypeModel);
    }

    findSampleTypeByCode(sample_type_code: string) {
        return SampleTypeModel.findOne({ sample_type_code });
    }
}