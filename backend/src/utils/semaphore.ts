/**
 * A minimal in-process counting semaphore used to bound how many heavy tasks
 * (e.g. LibreOffice PDF conversions) run concurrently, providing backpressure so
 * a burst of requests cannot spawn an unbounded number of external processes.
 * Waiters are released in FIFO order.
 */
export class Semaphore {
    private available: number;
    private readonly waiters: Array<() => void> = [];

    constructor(maxConcurrency: number) {
        this.available = Math.max(1, Math.floor(maxConcurrency) || 1);
    }

    async acquire(): Promise<() => void> {
        if (this.available > 0) {
            this.available--;
            return this.makeReleaseOnce();
        }
        return new Promise<() => void>((resolve) => {
            this.waiters.push(() => resolve(this.makeReleaseOnce()));
        });
    }

    async runExclusive<T>(task: () => Promise<T>): Promise<T> {
        const release = await this.acquire();
        try {
            return await task();
        } finally {
            release();
        }
    }

    private makeReleaseOnce(): () => void {
        let released = false;
        return () => {
            if (released) {
                return;
            }
            released = true;
            const next = this.waiters.shift();
            if (next) {
                // Hand the slot directly to the next waiter (count stays full).
                next();
            } else {
                this.available++;
            }
        };
    }
}
