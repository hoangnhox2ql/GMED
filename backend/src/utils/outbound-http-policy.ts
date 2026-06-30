import BadRequestError from "../errors/bad-request.error";
import { getEnvConfig } from "../config/env.config";

const METADATA_HOSTS = new Set([
    "169.254.169.254",
    "::ffff:169.254.169.254",
    "[::ffff:169.254.169.254]",
]);

const isPrivateIpHost = (hostname: string) => {
    if (hostname === "localhost" || hostname === "::1" || hostname === "[::1]") {
        return true;
    }

    if (hostname.startsWith("127.")) {
        return true;
    }

    const parts = hostname.split(".").map(Number);
    if (parts.length !== 4 || parts.some((part) => Number.isNaN(part))) {
        return false;
    }

    const [first, second] = parts;
    return (
        first === 10 ||
        (first === 172 && second >= 16 && second <= 31) ||
        (first === 192 && second === 168) ||
        (first === 169 && second === 254)
    );
};

export const validateOutboundUrl = (url: string) => {
    let parsedUrl: URL;
    try {
        parsedUrl = new URL(url);
    } catch {
        throw new BadRequestError("Invalid outbound request URL");
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new BadRequestError("Unsupported outbound request protocol");
    }

    if (parsedUrl.username || parsedUrl.password) {
        throw new BadRequestError("Outbound request credentials are not allowed in URL");
    }

    const hostname = parsedUrl.hostname.toLowerCase();
    if (METADATA_HOSTS.has(hostname)) {
        throw new BadRequestError("Outbound request host is not allowed");
    }

    const { allowedHosts, allowPrivateNetworks } = getEnvConfig().outboundHttp;
    if (allowedHosts.length > 0) {
        if (!allowedHosts.includes(hostname)) {
            throw new BadRequestError("Outbound request host is not in the allowlist");
        }
        return;
    }

    if (!allowPrivateNetworks && isPrivateIpHost(hostname)) {
        throw new BadRequestError("Outbound request private network host is not allowed");
    }
};
