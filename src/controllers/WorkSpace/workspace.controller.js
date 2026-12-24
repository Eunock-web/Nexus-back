import { parseId, validateData } from "#lib/validate";
import { createWorkspaceSchema } from "#schemas/workspace/create.schema";
import { InvitationService } from "#services/workSpace/invitation.service";
import { WorkSpaceService } from "#services/workSpace/workspace.service";

export class WorkSpaceController {
  static async create(req, res) {
    const data = validateData(createWorkspaceSchema, req.body);
    const result = await WorkSpaceService.create(data, req.user.id);

    res.status(201).json({
      success: true,
      response: "Espace de travail créé avec succès",
      ...result,
    });
  }

  static async acceptInvitation(req, res) {
    await InvitationService.accept(req.params.token);

    res.json({ success: true, response: "Invitation acceptée avec succès" });
  }

  static async getMine(req, res) {
    const workspaces = await WorkSpaceService.findAllByUser(req.user.id);

    res.json({ success: true, workspaces });
  }

  static async getById(req, res) {
    const workspace = await WorkSpaceService.findById(parseId(req.params.id), req.user.id);

    res.json({ success: true, workspace });
  }

  static async getMembers(req, res) {
    const members = await WorkSpaceService.findMembers(parseId(req.params.id), req.user.id);

    res.json({ success: true, members });
  }
}
