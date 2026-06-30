process.env.NODE_ENV = "dev";

// Safety: force the whole test run onto a dedicated *_test database. Locally,
// `npm test` inherits the dev MONGO_DB_URI (e.g. lis_dev) and the integration/
// regression suites would otherwise create/drop data in it — which has wiped
// seeded admin roles before. Tests self-seed their own fixtures, so a fresh
// suffixed DB is safe. Idempotent: a name already ending in _test is left as-is.
const uri = process.env.MONGO_DB_URI;
if (uri) {
    process.env.MONGO_DB_URI = uri.replace(
        /\/([^/?]+)(\?|$)/,
        (full, dbName: string, tail: string) =>
            /_test$/i.test(dbName) ? full : `/${dbName}_test${tail}`
    );
}
