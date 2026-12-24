import { afterAll, afterEach, beforeEach, expect, jest, test } from "@jest/globals";
import {
  createClient,
  extractToken,
  PASSWORD,
  prisma,
  registerAndLogin,
  resetDatabase,
  waitForMail,
} from "./helpers/setup.js";

const EMAIL = "octocat@example.com";
let emails;

const json = (data) => ({ ok: true, json: async () => data });

beforeEach(async () => {
  await resetDatabase();
  emails = [{ email: EMAIL, primary: true, verified: true }];
  jest.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
    if (url.endsWith("/access_token")) return json({ access_token: "gh-token" });
    if (url.endsWith("/user/emails")) return json(emails);
    return json({ id: 42, login: "octocat", name: "Octo Cat", avatar_url: "https://a.test/o.png" });
  });
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => prisma.$disconnect());

async function loginWithGithub(client = createClient()) {
  const { headers } = await client.get("/api/Oauth/github/redirect").expect(302);
  const state = new URL(headers.location).searchParams.get("state");
  return client.get("/api/Oauth/github/callback").query({ code: "abc", state });
}

test("crée un compte vérifié, puis retrouve le même même si l'email GitHub change", async () => {
  const first = await loginWithGithub();
  expect(first.status).toBe(200);
  expect(first.body.user).toMatchObject({ email: EMAIL, firstname: "Octo", lastname: "Cat" });

  emails = [{ email: "autre@example.com", primary: true, verified: true }];
  const second = await loginWithGithub();
  expect(second.body.user.id).toBe(first.body.user.id);
  expect(await prisma.user.count()).toBe(1);
});

test("refuse un callback sans state, avec un mauvais state ou lancé par un autre navigateur", async () => {
  const client = createClient();
  const { headers } = await client.get("/api/Oauth/github/redirect");
  const state = new URL(headers.location).searchParams.get("state");
  const callback = (agent, query) => agent.get("/api/Oauth/github/callback").query(query);

  await callback(createClient(), { code: "abc", state }).expect(400);
  await callback(client, { code: "abc", state: "faux" }).expect(400);
  await callback(client, { code: "abc" }).expect(400);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("refuse un email GitHub non vérifié", async () => {
  emails = [{ email: EMAIL, primary: true, verified: false }];
  expect((await loginWithGithub()).status).toBe(400);
  expect(await prisma.user.count()).toBe(0);
});

test("retire les accès d'un compte non vérifié ouvert à l'avance avec cet email", async () => {
  const attacker = await registerAndLogin(EMAIL);
  await prisma.user.update({ where: { email: EMAIL }, data: { isVerified: false } });
  expect((await loginWithGithub()).status).toBe(200);

  await attacker.client.post("/api/refresh").expect(401);
  await attacker.client.post("/api/login").send({ email: EMAIL, password: PASSWORD }).expect(401);
});

test("lie un compte vérifié en gardant son mot de passe, et respecte la 2FA", async () => {
  const { client, userId } = await registerAndLogin(EMAIL);
  expect((await loginWithGithub()).body.user.id).toBe(userId);
  await client.post("/api/login").send({ email: EMAIL, password: PASSWORD }).expect(200);

  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnable: true, twoFactorSecret: "x" },
  });
  const { body } = await loginWithGithub();
  expect(body.requires2FA).toBe(true);
  expect(body).not.toHaveProperty("accessToken");
});

// Un attaquant crée un compte avec son GitHub, puis lui donne l'email de la victime
async function hijackEmailWithGithub() {
  emails = [{ email: "attacker@example.com", primary: true, verified: true }];
  const { body } = await loginWithGithub();
  await prisma.user.update({
    where: { id: body.user.id },
    data: { email: EMAIL, isVerified: false, twoFactorEnable: true, twoFactorSecret: "x" },
  });
  return body.user.id;
}

test("la réinitialisation du mot de passe retire les accès OAuth et 2FA d'un compte non vérifié", async () => {
  const hijackedId = await hijackEmailWithGithub();
  const victim = createClient();
  await victim.post("/api/forgot-password").send({ email: EMAIL }).expect(200);
  const token = extractToken(await waitForMail(EMAIL), "reset-password");
  await victim.post("/api/update-password").send({ token, password: PASSWORD }).expect(200);

  const login = await victim.post("/api/login").send({ email: EMAIL, password: PASSWORD });
  expect(login.body.accessToken).toBeDefined();
  expect(await prisma.oAuth.count({ where: { userId: hijackedId } })).toBe(0);
});

test("la réinitialisation garde l'OAuth et la 2FA d'un compte vérifié", async () => {
  const { body } = await loginWithGithub();
  await prisma.user.update({
    where: { id: body.user.id },
    data: { twoFactorEnable: true, twoFactorSecret: "x" },
  });
  const client = createClient();
  await client.post("/api/forgot-password").send({ email: EMAIL }).expect(200);
  const token = extractToken(await waitForMail(EMAIL), "reset-password");
  await client.post("/api/update-password").send({ token, password: PASSWORD }).expect(200);

  const login = await client.post("/api/login").send({ email: EMAIL, password: PASSWORD });
  expect(login.body.requires2FA).toBe(true);
  expect(await prisma.oAuth.count()).toBe(1);
});

test("une connexion par un autre provider retire l'accès OAuth de l'attaquant", async () => {
  const hijackedId = await hijackEmailWithGithub();
  const { UserService } = await import("#services/auth/user.service");
  await UserService.loginWithOAuth(
    { email: EMAIL, name: "Victime", provider: "google", providerAccountId: "victim" },
    {},
  );

  const accounts = await prisma.oAuth.findMany({ where: { userId: hijackedId } });
  expect(accounts.map((account) => account.provider)).toEqual(["google"]);
});

test("répond 503 si le provider n'est pas configuré", async () => {
  await createClient().get("/api/Oauth/google/redirect").expect(503);
});
