import { Semaphore } from "../../../utils/semaphore";

const flush = () => new Promise((resolve) => setImmediate(resolve));

const deferred = () => {
    let resolve!: () => void;
    const promise = new Promise<void>((r) => (resolve = r));
    return { promise, resolve };
};

describe("Semaphore", () => {
    it("never runs more than the configured number of tasks at once", async () => {
        const sem = new Semaphore(2);
        let active = 0;
        let peak = 0;
        const gates = [deferred(), deferred(), deferred(), deferred()];

        const runs = gates.map((gate) =>
            sem.runExclusive(async () => {
                active++;
                peak = Math.max(peak, active);
                await gate.promise;
                active--;
            })
        );

        await flush();
        expect(active).toBe(2); // only two slots

        gates[0].resolve();
        await flush();
        expect(active).toBe(2); // a queued task took the freed slot

        gates[1].resolve();
        gates[2].resolve();
        gates[3].resolve();
        await Promise.all(runs);

        expect(peak).toBe(2);
    });

    it("runs tasks immediately when below the limit", async () => {
        const sem = new Semaphore(3);
        const results = await Promise.all([
            sem.runExclusive(async () => "a"),
            sem.runExclusive(async () => "b"),
        ]);
        expect(results).toEqual(["a", "b"]);
    });

    it("releases the slot even when the task throws", async () => {
        const sem = new Semaphore(1);
        await expect(
            sem.runExclusive(async () => {
                throw new Error("boom");
            })
        ).rejects.toThrow("boom");

        // The slot must be free again for the next task.
        await expect(sem.runExclusive(async () => "ok")).resolves.toBe("ok");
    });

    it("treats a non-positive limit as a single slot", async () => {
        const sem = new Semaphore(0);
        let active = 0;
        let peak = 0;
        const gates = [deferred(), deferred()];
        const runs = gates.map((gate) =>
            sem.runExclusive(async () => {
                active++;
                peak = Math.max(peak, active);
                await gate.promise;
                active--;
            })
        );
        await flush();
        expect(active).toBe(1);
        gates[0].resolve();
        gates[1].resolve();
        await Promise.all(runs);
        expect(peak).toBe(1);
    });
});
