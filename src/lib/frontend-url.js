import { env } from "#config/env";

const baseUrl = env.FRONTEND_URL.replace(/\/+$/, "");

export function frontendUrl(path) {
  return `${baseUrl}/${path}`;
}
