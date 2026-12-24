import { NotFoundException } from "#lib/exceptions";
import { logger } from "#lib/logger";
import prisma from "#lib/prisma";
import { UserService } from "#services/auth/user.service";
import { assertCanRead, memberOf } from "#services/workSpace/access.service";
import { InvitationService } from "#services/workSpace/invitation.service";

const memberSelect = {
  role: true,
  user: { select: { firstname: true, lastname: true, avatarUrl: true } },
};

const workspaceSelect = {
  id: true,
  name: true,
  slug: true,
  logoUrl: true,
  createdAt: true,
  workSpaceMembers: { select: memberSelect },
};

export class WorkSpaceService {
  /** Crée l'espace, son propriétaire et l'invitation éventuelle en une seule écriture atomique. */
  static async create({ name, slug, logoUrl, email }, userId) {
    const owner = await UserService.findById(userId);
    const invitation = email && InvitationService.prepare(email, userId);

    const workspace = await prisma.workSpace.create({
      data: {
        name,
        slug,
        logoUrl,
        ownerId: userId,
        workSpaceMembers: { create: { role: "OWNER", userId } },
        ...(invitation && { invitations: { create: invitation.data } }),
      },
      include: {
        // Sans le token : seul l'email invité doit le recevoir
        invitations: {
          select: { id: true, email: true, role: true, status: true, expiresAt: true },
        },
      },
    });

    if (!invitation) {
      return { workspace };
    }

    // L'espace existe déjà : un échec d'envoi est signalé, mais n'annule pas la création
    let invitationSent = true;
    try {
      await InvitationService.sendEmail({
        email,
        token: invitation.token,
        inviterName: owner.firstname,
        workspaceName: name,
      });
    } catch (error) {
      invitationSent = false;
      logger.error({ err: error, workspaceId: workspace.id }, "Échec de l'envoi de l'invitation");
    }

    return { workspace, invitationSent };
  }

  static async findAllByUser(userId) {
    return prisma.workSpace.findMany({
      where: memberOf(userId),
      select: workspaceSelect,
      orderBy: { createdAt: "desc" },
    });
  }

  static async findById(id, userId) {
    const workspace = await prisma.workSpace.findFirst({
      where: { id, ...memberOf(userId) },
      select: workspaceSelect,
    });

    if (!workspace) {
      throw new NotFoundException("Espace de travail introuvable");
    }

    return workspace;
  }

  static async findMembers(workspaceId, userId) {
    await assertCanRead(userId, workspaceId);

    return prisma.workSpaceMembers.findMany({
      where: { workSpaceId: workspaceId },
      select: memberSelect,
    });
  }
}
