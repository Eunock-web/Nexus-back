import { afterAll, afterEach, beforeEach, expect, jest, test } from "@jest/globals";

Object.assign(process.env, {
  GOOGLE_ID_CLIENT: "google-id",
  GOOGLE_CLIENT_SECRET: "google-secret",
  GOOGLE_REDIRECT_URI: "http://api.test/api/Oauth/google/callback",
});
const { createClient, prisma, resetDatabase } = await import("./helpers/setup.js");
const { OAuth2Client } = await import("google-auth-library");

const EMAIL = "marie@example.com";
let payload;

beforeEach(async () => {
  await resetDatabase();
  payload = { sub: "g-1", email: EMAIL, email_verified: true, name: "Marie Curie" };
  jest
    .spyOn(OAuth2Client.prototype, "getToken")
    .mockResolvedValue({ tokens: { id_token: "id-token" } });
  jest
    .spyOn(OAuth2Client.prototype, "verifyIdToken")
    .mockImplementation(async () => ({ getPayload: () => payload }));
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => prisma.$disconnect());

async function loginWithGoogle() {
  const client = createClient();
  const { headers } = await client.get("/api/Oauth/google/redirect").expect(302);
  const state = new URL(headers.location).searchParams.get("state");
  const res = await client.get("/api/Oauth/google/callback").query({ code: "abc", state });
  return { client, res };
}

test("connecte un utilisateur Google et ouvre une session", async () => {
  const { client, res } = await loginWithGoogle();
  expect(res.status).toBe(200);
  expect(res.body.user).toMatchObject({ email: EMAIL, firstname: "Marie", lastname: "Curie" });
  expect(OAuth2Client.prototype.verifyIdToken).toHaveBeenCalledWith({
    idToken: "id-token",
    audience: "google-id",
  });
  await client.post("/api/refresh").expect(200);
});

test("refuse un email Google non vérifié et masque les erreurs du provider", async () => {
  payload.email_verified = false;
  expect((await loginWithGoogle()).res.status).toBe(400);

  OAuth2Client.prototype.getToken.mockRejectedValue(new Error("détail interne"));
  const { res } = await loginWithGoogle();
  expect(res.status).toBe(502);
  expect(JSON.stringify(res.body)).not.toContain("détail interne");
  expect(await prisma.user.count()).toBe(0);
});
