import { Router } from "express";
import { SprintController } from "#controllers/Sprint/create.controller";
import { isAuth } from "#middlewares/auth.middleware";

const sprintRouter = Router();

sprintRouter.post("/create/:projectId", isAuth, SprintController.create);

export default sprintRouter;
