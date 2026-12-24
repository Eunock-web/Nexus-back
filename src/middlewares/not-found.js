import { NotFoundException } from "#lib/exceptions";

export function notFoundHandler(req) {
  throw new NotFoundException(`Route ${req.method} ${req.path} introuvable`);
}
