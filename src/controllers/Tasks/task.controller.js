import { parseId, validateData } from "#lib/validate";
import { createTaskSchema } from "#schemas/Tasks/task.schema";
import { TaskService } from "#services/Tasks/task.service";

export class TaskController {
  static async create(req, res) {
    const sprintId = parseId(req.params.sprintId, "sprintId");
    const data = validateData(createTaskSchema, req.body);
    const task = await TaskService.create(data, sprintId, req.user.id);

    res.status(201).json({ success: true, response: "Tâche créée avec succès", data: task });
  }
}
