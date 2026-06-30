import { BaseRepository } from "../../../repositories/base.repository";

describe("BaseRepository", () => {
    it("runs schema validators on updateById", () => {
        const model: any = {
            findByIdAndUpdate: jest.fn(),
        };
        const repository = new BaseRepository<any>(model);

        repository.updateById("507f1f77bcf86cd799439011", { name: "updated" } as any);

        expect(model.findByIdAndUpdate).toHaveBeenCalledWith(
            "507f1f77bcf86cd799439011",
            { name: "updated" },
            expect.objectContaining({
                new: true,
                runValidators: true,
                context: "query",
            })
        );
    });

    it("runs schema validators on findOneAndUpdate", () => {
        const model: any = {
            findOneAndUpdate: jest.fn(),
        };
        const repository = new BaseRepository<any>(model);

        repository.update({ name: "old" } as any, { name: "new" } as any);

        expect(model.findOneAndUpdate).toHaveBeenCalledWith(
            { name: "old" },
            { name: "new" },
            expect.objectContaining({
                new: true,
                runValidators: true,
                context: "query",
            })
        );
    });

    it("runs schema validators on updateMany", () => {
        const model: any = {
            updateMany: jest.fn(),
        };
        const repository = new BaseRepository<any>(model);

        repository.updateByIds(
            ["507f1f77bcf86cd799439011"],
            { status: false } as any
        );

        expect(model.updateMany).toHaveBeenCalledWith(
            { _id: { $in: ["507f1f77bcf86cd799439011"] } },
            { status: false },
            expect.objectContaining({
                runValidators: true,
                context: "query",
            })
        );
    });
});
