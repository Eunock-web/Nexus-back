import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { env } from "#config/env";
import { httpLogger } from "#lib/logger";
import { specs } from "#lib/swagger";
import { errorHandler } from "#middlewares/error-handler";
import { notFoundHandler } from "#middlewares/not-found";
import oauthRouter from "#routes/auth/oauth.routes";
import userRouter from "#routes/auth/user.routes";
import projectRouter from "#routes/workspace/project.route";
import sprintRouter from "#routes/workspace/sprint.route";
import taskRouter from "#routes/workspace/task.route";
import workspaceRouter from "#routes/workspace/workspace.route";

const app = express();

app.set("trust proxy", env.TRUST_PROXY);

// Middlewares
app.use(httpLogger);
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGINS,
    credentials: true, // Autorise l'envoi des cookies
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json());
app.use(cookieParser());

app.get("/favicon.ico", (req, res) => res.status(204).end());

// Documentation Swagger
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(specs, {
    swaggerOptions: { persistAuthorization: true },
    customCss: ".topbar { display: none }",
  }),
);

// Routes
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "API Express opérationnelle",
    documentation: "/api-docs",
  });
});

app.use("/api/Oauth", oauthRouter);
app.use("/api/workspace", workspaceRouter);
app.use("/api/project", projectRouter);
app.use("/api/sprint", sprintRouter);
app.use("/api/task", taskRouter);
// En dernier : ce routeur contient la route générique /api/:id
app.use("/api", userRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
