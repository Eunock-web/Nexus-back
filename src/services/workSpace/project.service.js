import prisma from "#lib/prisma";
import { assertCanRead, assertCanWrite } from "#services/workSpace/access.service";

const projectSelect = {
  id: true,
  name: true,
  description: true,
  workspaceId: true,
  projectTags: { select: { id: true, name: true, color: true } },
};

export class ProjectService {
  static async create({ name, description, tagname, couleur }, workspaceId, userId) {
    await assertCanWrite(userId, workspaceId);

    return prisma.project.create({
      data: {
        name,
        description,
        workspaceId,
        ...(tagname && { projectTags: { create: { name: tagname, color: couleur } } }),
      },
      select: projectSelect,
    });
  }

  static async findAllByWorkspace(workspaceId, userId) {
    await assertCanRead(userId, workspaceId);

    return prisma.project.findMany({
      where: { workspaceId, deletedAt: null },
      select: projectSelect,
      orderBy: { id: "asc" },
    });
  }
}
