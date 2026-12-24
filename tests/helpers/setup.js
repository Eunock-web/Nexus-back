import { jest } from "@jest/globals";

const databaseUrl = process.env.TEST_DATABASE_URL;

// Les tests vident les tables : on refuse toute base qui n'est pas explicitement une base de test
if (!databaseUrl || !new URL(databaseUrl).pathname.includes("test")) {
  throw new Error('TEST_DATABASE_URL doit pointer vers une base dont le nom contient "test"');
}

Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: databaseUrl,
  JWT_SECRET: "test-secret-test-secret-test-secret-test",
  FRONTEND_URL: "http://front.test/",
  CORS_ORIGINS: "http://front.test",
  TRUST_PROXY: "1",
  GITHUB_ID_CLIENT: "github-id",
  GITHUB_CLIENT_SECRET: "github-secret",
  GITHUB_REDIRECT_URI: "http://api.test/api/Oauth/github/callback",
});

export const sendMail = jest.fn();
jest.unstable_mockModule("#lib/mailer", () => ({ sendMail }));

const { default: supertest } = await import("supertest");
export const { default: app } = await import("../../src/app.js");
export const { default: prisma } = await import("#lib/prisma");

export const PASSWORD = "Password123";

let ipCounter = 0;
/** Chaque client a sa propre IP, donc ses propres compteurs de limitation. */
export function createClient() {
  ipCounter += 1;
  const ip = `10.0.${ipCounter >> 8}.${ipCounter & 255}`;
  const agent = supertest.agent(app);
  agent.set("X-Forwarded-For", ip);
  return agent;
}

export async function resetDatabase() {
  sendMail.mockReset().mockResolvedValue(undefined);
  await prisma.workSpace.deleteMany();
  await prisma.user.deleteMany();
}

/** Attend le prochain email envoyé en arrière-plan et renvoie son HTML. */
export async function waitForMail(to) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const mail = sendMail.mock.calls.findLast(([message]) => message.to === to)?.[0];
    if (mail) return mail.html;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`Aucun email envoyé à ${to}`);
}

export const extractOtp = (html) => html.match(/class="otp-code">(\d{6})</)[1];
export const extractToken = (html, path) => html.match(new RegExp(`${path}/([\\w-]+)`))[1];

export async function register(email, client = createClient()) {
  await client
    .post("/api/register")
    .send({ email, password: PASSWORD, firstname: "Jean" })
    .expect(201);
  return client;
}

/** Inscrit un utilisateur, valide son email puis le connecte. */
export async function registerAndLogin(email, client = createClient()) {
  await register(email, client);
  await prisma.user.update({ where: { email }, data: { isVerified: true } });
  const { body } = await client.post("/api/login").send({ email, password: PASSWORD }).expect(200);
  return { client, userId: body.user.id, auth: { Authorization: `Bearer ${body.accessToken}` } };
}
