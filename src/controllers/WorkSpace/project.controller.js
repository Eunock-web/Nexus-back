import { parseId, validateData } from "#lib/validate";
import { createProjectSchema } from "#schemas/workspace/project.schema";
import { ProjectService } from "#services/workSpace/project.service";

export class ProjectController {
  static async create(req, res) {
    const workspaceId = parseId(req.params.workspaceId, "workspaceId");
    const data = validateData(createProjectSchema, req.body);
    const project = await ProjectService.create(data, workspaceId, req.user.id);

    res.status(201).json({
      success: true,
      message: "Projet créé avec succès",
      response: project,
    });
  }

  static async getAll(req, res) {
    const workspaceId = parseId(req.params.workspaceId, "workspaceId");
    const projects = await ProjectService.findAllByWorkspace(workspaceId, req.user.id);

    res.json({ success: true, projects });
  }
}
