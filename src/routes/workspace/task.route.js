import { Router } from "express";
import { TaskController } from "#controllers/Tasks/task.controller";
import { isAuth } from "#middlewares/auth.middleware";

const taskRouter = Router();

taskRouter.post("/create/:sprintId", isAuth, TaskController.create);

export default taskRouter;
