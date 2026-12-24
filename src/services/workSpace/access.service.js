import { ForbiddenException, NotFoundException } from "#lib/exceptions";
import prisma from "#lib/prisma";

const WRITE_ROLES = ["OWNER", "ADMIN", "MEMBER"];

/** Filtre Prisma : espaces de travail dont `userId` est membre. */
export const memberOf = (userId) => ({ workSpaceMembers: { some: { userId } } });

/** 404 et non 403 pour un non-membre : l'existence de l'espace de travail n'est pas révélée. */
export async function assertCanRead(userId, workspaceId) {
  const member = await prisma.workSpaceMembers.findUnique({
    where: { userId_workSpaceId: { userId, workSpaceId: workspaceId } },
    select: { role: true },
  });

  if (!member) {
    throw new NotFoundException("Espace de travail introuvable");
  }

  return member;
}

export async function assertCanWrite(userId, workspaceId) {
  const { role } = await assertCanRead(userId, workspaceId);

  if (!WRITE_ROLES.includes(role)) {
    throw new ForbiddenException("Votre rôle ne permet pas cette action");
  }
}
