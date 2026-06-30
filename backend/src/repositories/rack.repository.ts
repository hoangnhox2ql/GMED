import { IRack } from "../interfaces/rack.interface";
import { RackModel } from "../models/rack.model";
import { BaseRepository } from "./base.repository";

export class RackRepository extends BaseRepository<IRack> {
    constructor() {
        super(RackModel);
    }
}
