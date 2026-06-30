import helmet from "helmet";
import { getEnvConfig } from "./env.config";

function getConnectSrc() {
  return ["'self'", ...getEnvConfig().allowedOrigins];
}

export const cspOptions: Parameters<typeof helmet.contentSecurityPolicy>[0] = {
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'trusted-cdn.com'"],
    objectSrc: ["'none'"],
    connectSrc: getConnectSrc(),
  },
};
