import { NotFoundException } from "#lib/exceptions";
import prisma from "#lib/prisma";
import { assertCanWrite, memberOf } from "#services/workSpace/access.service";

export class SprintService {
  static async create({ name, startDate, endDate }, projectId, userId) {
    const project = await prisma.project.findFirst({
      where: { id: projectId, deletedAt: null, workspace: memberOf(userId) },
      select: { workspaceId: true },
    });

    if (!project) {
      throw new NotFoundException("Projet introuvable");
    }

    await assertCanWrite(userId, project.workspaceId);
    return prisma.sprint.create({ data: { name, startDate, endDate, projectId } });
  }
}
