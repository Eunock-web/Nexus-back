import { parseId, validateData } from "#lib/validate";
import { createSprintSchema } from "#schemas/Sprint/create.schema";
import { SprintService } from "#services/Sprint/sprint.service";

export class SprintController {
  static async create(req, res) {
    const projectId = parseId(req.params.projectId, "projectId");
    const data = validateData(createSprintSchema, req.body);
    const sprint = await SprintService.create(data, projectId, req.user.id);

    res.status(201).json({ success: true, response: "Sprint créé avec succès", data: sprint });
  }
}
