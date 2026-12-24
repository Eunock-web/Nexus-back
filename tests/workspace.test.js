import { afterAll, beforeEach, expect, test } from "@jest/globals";
import {
  createClient,
  extractToken,
  prisma,
  registerAndLogin,
  resetDatabase,
  sendMail,
  waitForMail,
} from "./helpers/setup.js";

const GUEST_EMAIL = "marie@example.com";
let owner;
let outsider;
let workspaceId;

const post = (user, url, data) => user.client.post(url).set(user.auth).send(data);
const get = (user, url) => user.client.get(url).set(user.auth);

beforeEach(async () => {
  await resetDatabase();
  owner = await registerAndLogin("jean@example.com");
  outsider = await registerAndLogin(GUEST_EMAIL);
  const { body } = await post(owner, "/api/workspace/create", { name: "Équipe", slug: "equipe" });
  workspaceId = body.workspace.id;
});
afterAll(() => prisma.$disconnect());

test("un non-membre ne voit ni ne modifie rien", async () => {
  const { body } = await post(owner, `/api/project/create/${workspaceId}`, { name: "Site" });
  const projectId = body.response.id;
  const dates = { startDate: "2026-01-01", endDate: "2026-01-15" };
  const sprint = await post(owner, `/api/sprint/create/${projectId}`, { name: "S01", ...dates });

  await get(outsider, `/api/workspace/${workspaceId}`).expect(404);
  await get(outsider, `/api/workspace/members/${workspaceId}`).expect(404);
  await get(outsider, `/api/project/list/${workspaceId}`).expect(404);
  await post(outsider, `/api/project/create/${workspaceId}`, { name: "Pirate" }).expect(404);
  await post(outsider, `/api/sprint/create/${projectId}`, { name: "S02", ...dates }).expect(404);
  await post(outsider, `/api/task/create/${sprint.body.data.id}`, { title: "Pirate" }).expect(404);
  expect((await get(outsider, "/api/workspace")).body.workspaces).toEqual([]);
  expect((await get(outsider, `/api/workspace/user/${owner.userId}`)).body.workspaces).toEqual([]);
});

test("les utilisateurs ne sont visibles qu'entre membres d'un même espace", async () => {
  await createClient().get("/api").expect(401);
  await createClient().get(`/api/${owner.userId}`).expect(401);
  await get(outsider, `/api/${owner.userId}`).expect(404);

  await prisma.workSpaceMembers.create({
    data: { userId: outsider.userId, workSpaceId: workspaceId },
  });
  await get(outsider, `/api/${owner.userId}`).expect(200);
  expect((await get(outsider, "/api")).body.users).toHaveLength(2);
});

test("crée projet, sprint et tâche, et masque les projets supprimés", async () => {
  const project = await post(owner, `/api/project/create/${workspaceId}`, {
    name: "Site",
    tagname: "web",
    couleur: "#ff0000",
  }).expect(201);
  const projectId = project.body.response.id;
  expect(project.body.response.projectTags).toMatchObject([{ name: "web", color: "#ff0000" }]);

  const sprint = await post(owner, `/api/sprint/create/${projectId}`, {
    name: "Sprint 1",
    startDate: "2026-01-01",
    endDate: "2026-01-15T10:00:00Z",
  }).expect(201);
  const task = await post(owner, `/api/task/create/${sprint.body.data.id}`, {
    title: "Maquette",
  }).expect(201);
  expect(task.body.data).toMatchObject({ projectId, sprintId: sprint.body.data.id });

  await post(owner, `/api/sprint/create/${projectId}`, {
    name: "Sprint 2",
    startDate: "2026-01-15",
    endDate: "2026-01-01",
  }).expect(400);

  expect((await get(owner, `/api/project/list/${workspaceId}`)).body.projects).toHaveLength(1);
  await prisma.project.update({ where: { id: projectId }, data: { deletedAt: new Date() } });
  expect((await get(owner, `/api/project/list/${workspaceId}`)).body.projects).toEqual([]);
});

test("un GUEST lit mais n'écrit pas", async () => {
  await prisma.workSpaceMembers.create({
    data: { userId: outsider.userId, workSpaceId: workspaceId, role: "GUEST" },
  });
  await get(outsider, `/api/project/list/${workspaceId}`).expect(200);
  await post(outsider, `/api/project/create/${workspaceId}`, { name: "Site" }).expect(403);
});

test("invite par email sans exposer le token, avec un contenu échappé", async () => {
  sendMail.mockClear();
  const { body } = await post(owner, "/api/workspace/create", {
    name: '<a href="//evil">x</a>',
    slug: "invites",
    email: GUEST_EMAIL,
  }).expect(201);
  expect(body.invitationSent).toBe(true);
  expect(body.workspace.invitations[0]).not.toHaveProperty("token");

  const html = await waitForMail(GUEST_EMAIL);
  expect(html).not.toContain('<a href="//evil">');
  const token = extractToken(html, "verify");

  await createClient().get(`/api/workspace/verify/${token}`).expect(200);
  await createClient().get(`/api/workspace/verify/${token}`).expect(404);
  await get(outsider, `/api/workspace/${body.workspace.id}`).expect(200);
});

test("refuse les identifiants et corps invalides avec un code 4xx", async () => {
  await get(owner, "/api/workspace/abc").expect(400);
  await get(owner, "/api/project/list/99999999999").expect(400);
  await post(owner, "/api/workspace/create", { name: "Équipe", slug: "equipe" }).expect(409);
  await owner.client
    .post("/api/login")
    .set("Content-Type", "application/json")
    .send("{oops")
    .expect(400);
});
