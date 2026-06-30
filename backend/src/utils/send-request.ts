import BadRequestError from "../errors/bad-request.error";
import { getEnvConfig } from "../config/env.config";
import { validateOutboundUrl } from "./outbound-http-policy";

const parseResponseBody = async (response: Response) => {
    const contentType = response.headers?.get?.("content-type") || "";
    if (contentType.includes("application/json") || !response.text) {
        return response.json();
    }

    const text = await response.text();
    if (!text) {
        return {};
    }

    try {
        return JSON.parse(text);
    } catch {
        return { message: text };
    }
};

export const sendRequest = async (
    url: string,
    config: any,
    errorMessage: string,
    timeoutMs = getEnvConfig().outboundHttp.timeoutMs
) => {
    validateOutboundUrl(url);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(config),
            signal: controller.signal,
        });

        const data = await parseResponseBody(response);

        if (!response.ok) {
            throw new BadRequestError(data?.message || errorMessage);
        }

        return data;
    } catch (error: any) {
        if (error instanceof BadRequestError) {
            throw error;
        }
        if (error?.name === "AbortError") {
            throw new BadRequestError(`${errorMessage}: request timeout`);
        }
        throw new BadRequestError(error?.message || errorMessage);
    } finally {
        clearTimeout(timeout);
    }
};
