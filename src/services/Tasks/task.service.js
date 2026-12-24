import { NotFoundException } from "#lib/exceptions";
import prisma from "#lib/prisma";
import { assertCanWrite, memberOf } from "#services/workSpace/access.service";

export class TaskService {
  /** Le projet est déduit du sprint : le client ne peut pas rattacher la tâche à un autre projet. */
  static async create({ title, description, startDate, endDate }, sprintId, userId) {
    const sprint = await prisma.sprint.findFirst({
      where: { id: sprintId, project: { deletedAt: null, workspace: memberOf(userId) } },
      select: { projectId: true, project: { select: { workspaceId: true } } },
    });

    if (!sprint) {
      throw new NotFoundException("Sprint introuvable");
    }

    await assertCanWrite(userId, sprint.project.workspaceId);
    return prisma.task.create({
      data: { title, description, startDate, endDate, sprintId, projectId: sprint.projectId },
    });
  }
}
