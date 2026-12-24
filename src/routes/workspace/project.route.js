import { Router } from "express";
import { ProjectController } from "#controllers/WorkSpace/project.controller";
import { isAuth } from "#middlewares/auth.middleware";

const projectRouter = Router();

projectRouter.post("/create/:workspaceId", isAuth, ProjectController.create);
projectRouter.get("/list/:workspaceId", isAuth, ProjectController.getAll);

export default projectRouter;
