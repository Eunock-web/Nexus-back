import { generateToken, hashToken } from "#lib/crypto";
import { NotFoundException } from "#lib/exceptions";
import { frontendUrl } from "#lib/frontend-url";
import { sendMail } from "#lib/mailer";
import prisma from "#lib/prisma";
import { INVITATION_LIFETIME_DAYS, invitationTemplate } from "#templates/InviteLink";

export class InvitationService {
  /** Prépare une invitation. `token` est en clair : il ne doit partir que dans l'email. */
  static prepare(email, invitedById) {
    const token = generateToken();
    const expiresAt = new Date(Date.now() + INVITATION_LIFETIME_DAYS * 24 * 60 * 60 * 1000);

    return { token, data: { email, invitedById, expiresAt, token: hashToken(token) } };
  }

  static async sendEmail({ email, token, inviterName, workspaceName }) {
    await sendMail({
      to: email,
      subject: "Invitation à rejoindre un espace de travail Nexus",
      html: invitationTemplate({
        invitationLink: frontendUrl(`verify/${token}`),
        inviterName,
        workspaceName,
      }),
    });
  }

  /** Ajoute à l'espace de travail le compte dont l'email a reçu l'invitation. */
  static async accept(token) {
    const invitation = await prisma.invitation.findUnique({ where: { token: hashToken(token) } });

    if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt <= new Date()) {
      throw new NotFoundException("Invitation invalide ou expirée");
    }

    const user = await prisma.user.findUnique({ where: { email: invitation.email } });
    if (!user) {
      throw new NotFoundException("Créez d'abord un compte avec l'email qui a reçu l'invitation");
    }

    const { workspaceId: workSpaceId, role } = invitation;
    await prisma.$transaction([
      prisma.invitation.update({ where: { id: invitation.id }, data: { status: "ACCEPTED" } }),
      // Un membre existant garde son rôle actuel
      prisma.workSpaceMembers.upsert({
        where: { userId_workSpaceId: { userId: user.id, workSpaceId } },
        create: { userId: user.id, workSpaceId, role },
        update: {},
      }),
    ]);
  }
}
