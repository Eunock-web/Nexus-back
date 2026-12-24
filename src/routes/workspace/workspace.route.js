import { Router } from "express";
import { workspaceCreationLimiter } from "#config/rate-limiters";
import { WorkSpaceController } from "#controllers/WorkSpace/workspace.controller";
import { isAuth } from "#middlewares/auth.middleware";

const workspaceRouter = Router();

workspaceRouter.post("/create", isAuth, workspaceCreationLimiter, WorkSpaceController.create);
// Sans authentification : le token reçu par email identifie la personne invitée
workspaceRouter.get("/verify/:token", WorkSpaceController.acceptInvitation);
workspaceRouter.get("/", isAuth, WorkSpaceController.getMine);
// Alias historique de "/" : userId est ignoré, seuls les espaces de l'utilisateur connecté sont renvoyés
workspaceRouter.get("/user/:userId", isAuth, WorkSpaceController.getMine);
workspaceRouter.get("/members/:id", isAuth, WorkSpaceController.getMembers);
workspaceRouter.get("/:id", isAuth, WorkSpaceController.getById);

export default workspaceRouter;
