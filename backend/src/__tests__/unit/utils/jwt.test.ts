import jwt from "jsonwebtoken";
import { signJwt } from "../../../utils/jwt";

describe("signJwt", () => {
    const secret = "unit-test-secret";

    it("signs tokens with the HS256 algorithm", () => {
        const token = signJwt({ userId: "u1" }, secret);

        const decoded = jwt.decode(token, { complete: true }) as {
            header: { alg: string };
        };
        expect(decoded.header.alg).toBe("HS256");
    });

    it("still honours an explicit algorithm override", () => {
        const token = signJwt({ userId: "u1" }, secret, { algorithm: "HS512" });

        const decoded = jwt.decode(token, { complete: true }) as {
            header: { alg: string };
        };
        expect(decoded.header.alg).toBe("HS512");
    });

    it("a token forged with a non-HS256 algorithm is rejected when verification is pinned to HS256", () => {
        const forged = jwt.sign({ userId: "attacker" }, secret, {
            algorithm: "HS384",
        });

        expect(() =>
            jwt.verify(forged, secret, { algorithms: ["HS256"] })
        ).toThrow();
    });
});
