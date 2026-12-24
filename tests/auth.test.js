import { afterAll, beforeEach, describe, expect, test } from "@jest/globals";
import { generate } from "otplib";
import {
  createClient,
  extractOtp,
  extractToken,
  PASSWORD,
  prisma,
  register,
  registerAndLogin,
  resetDatabase,
  sendMail,
  waitForMail,
} from "./helpers/setup.js";

const EMAIL = "jean@example.com";
const getCookie = (res, name) =>
  res.headers["set-cookie"]?.find((cookie) => cookie.startsWith(`${name}=`));

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe("inscription et connexion", () => {
  test("ne renvoie ni le mot de passe ni le refresh token dans le JSON", async () => {
    const client = createClient();
    const registered = await client
      .post("/api/register")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(201);
    expect(registered.body.user).not.toHaveProperty("password");
    await prisma.user.update({ where: { email: EMAIL }, data: { isVerified: true } });

    const login = await client.post("/api/login").send({ email: EMAIL, password: PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body).not.toHaveProperty("refreshToken");

    const cookie = getCookie(login, "refreshToken");
    expect(cookie).toMatch(/HttpOnly/);
    const lifetime = new Date(cookie.match(/Expires=([^;]+)/)[1]) - Date.now();
    expect(lifetime).toBeGreaterThan(6 * 24 * 60 * 60 * 1000);
  });

  test("refuse un email déjà utilisé, un mot de passe faible et des données absentes", async () => {
    const { client } = await registerAndLogin(EMAIL);
    await client.post("/api/register").send({ email: EMAIL, password: PASSWORD }).expect(409);
    await client.post("/api/register").send({ email: "a@b.co", password: "weak" }).expect(400);
    await client.post("/api/login").expect(400);
  });

  test("l'inscription aboutit même si l'email ne part pas", async () => {
    sendMail.mockRejectedValue(new Error("SMTP"));
    await createClient()
      .post("/api/register")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(201);
  });

  test("même réponse pour un compte inconnu, un mauvais mot de passe et un compte OAuth", async () => {
    await registerAndLogin(EMAIL);
    await prisma.user.create({ data: { email: "oauth@example.com" } });

    for (const email of [EMAIL, "inconnu@example.com", "oauth@example.com"]) {
      const res = await createClient().post("/api/login").send({ email, password: "Wrong123" });
      expect([res.status, res.body.message]).toEqual([401, "Identifiants invalides"]);
    }
  });

  test("bloque après 5 essais de connexion", async () => {
    const client = createClient();
    for (let i = 0; i < 5; i += 1) {
      await client.post("/api/login").send({ email: EMAIL, password: "x" }).expect(401);
    }
    await client.post("/api/login").send({ email: EMAIL, password: "x" }).expect(429);
  });
});

describe("vérification de l'email", () => {
  test("bloque la connexion jusqu'à la validation, sans révéler l'état du compte", async () => {
    const client = await register(EMAIL);
    const login = (password) => client.post("/api/login").send({ email: EMAIL, password });

    await login("Wrong123").expect(401);
    const blocked = await login(PASSWORD).expect(403);
    expect(blocked.body.details).toEqual({ code: "EMAIL_NOT_VERIFIED" });
    expect(blocked.headers["set-cookie"]).toBeUndefined();
    expect(await prisma.session.count()).toBe(0);

    const code = extractOtp(await waitForMail(EMAIL));
    await client.post("/api/verify-email").send({ email: EMAIL, code }).expect(200);
    await login(PASSWORD).expect(200);
  });

  test("valide le compte avec le bon code, une seule fois", async () => {
    const client = await register(EMAIL);
    const code = extractOtp(await waitForMail(EMAIL));

    await client.post("/api/verify-email").send({ email: EMAIL, code }).expect(200);
    await client.post("/api/verify-email").send({ email: EMAIL, code }).expect(400);
    expect((await prisma.user.findUnique({ where: { email: EMAIL } })).isVerified).toBe(true);
  });

  test("invalide le code après 5 erreurs, même depuis des IP différentes", async () => {
    await register(EMAIL);
    const code = extractOtp(await waitForMail(EMAIL));
    const wrongCode = code === "000000" ? "000001" : "000000";
    const verify = (value) =>
      createClient().post("/api/verify-email").send({ email: EMAIL, code: value });

    for (let i = 0; i < 5; i += 1) await verify(wrongCode).expect(400);
    await verify(code).expect(400);
  });

  test("peut renvoyer un nouveau code", async () => {
    const client = await register(EMAIL);
    sendMail.mockClear();
    await client.post("/api/resend-verification").send({ email: EMAIL }).expect(200);
    const code = extractOtp(await waitForMail(EMAIL));
    await client.post("/api/verify-email").send({ email: EMAIL, code }).expect(200);
  });
});

describe("mot de passe oublié", () => {
  test("refuse de changer un mot de passe avec un simple email", async () => {
    const { client } = await registerAndLogin(EMAIL);
    await client
      .post("/api/update-password")
      .send({ email: EMAIL, password: "Hacked123" })
      .expect(400);
    await client.post("/api/login").send({ email: EMAIL, password: PASSWORD }).expect(200);
  });

  test("ne révèle pas si le compte existe", async () => {
    await registerAndLogin(EMAIL);
    const forgot = (email) => createClient().post("/api/forgot-password").send({ email });
    expect((await forgot(EMAIL)).body).toEqual((await forgot("inconnu@example.com")).body);
  });

  test("change le mot de passe avec le lien, une seule fois, et ferme les sessions", async () => {
    const { client } = await registerAndLogin(EMAIL);
    sendMail.mockClear();
    await client.post("/api/forgot-password").send({ email: EMAIL }).expect(200);
    const html = await waitForMail(EMAIL);
    expect(html).toContain("http://front.test/reset-password/");
    const token = extractToken(html, "reset-password");

    await client.get(`/api/reset-password/${token}`).expect(200);
    const update = () =>
      createClient().post("/api/update-password").send({ token, password: "Changed123" });
    const statuses = (await Promise.all([update(), update()])).map((res) => res.status);
    expect(statuses.sort()).toEqual([200, 404]);

    await client.post("/api/refresh").expect(401);
    await client.post("/api/login").send({ email: EMAIL, password: PASSWORD }).expect(401);
    await client.post("/api/login").send({ email: EMAIL, password: "Changed123" }).expect(200);
  });

  test("un code de vérification d'email ne sert pas de token de réinitialisation", async () => {
    const { client } = await registerAndLogin(EMAIL);
    const code = extractOtp(await waitForMail(EMAIL));
    await client.get(`/api/reset-password/${code}`).expect(404);
  });
});

describe("sessions", () => {
  test("refuse un refresh token à la place d'un access token", async () => {
    const { client } = await registerAndLogin(EMAIL);
    const login = await client.post("/api/login").send({ email: EMAIL, password: PASSWORD });
    const refreshToken = getCookie(login, "refreshToken").match(/=([^;]+)/)[1];

    await client.get("/api/profileUser").expect(401); // cookie seul
    await client.get("/api/profileUser").set("Authorization", `Bearer ${refreshToken}`).expect(401);
  });

  test("l'ancien refresh token est inutilisable après rotation", async () => {
    const { client } = await registerAndLogin(EMAIL);
    const login = await client.post("/api/login").send({ email: EMAIL, password: PASSWORD });
    const oldCookie = getCookie(login, "refreshToken").split(";")[0];

    const { body } = await client.post("/api/refresh").expect(200);
    await client
      .get("/api/profileUser")
      .set("Authorization", `Bearer ${body.accessToken}`)
      .expect(200);
    await createClient().post("/api/refresh").set("Cookie", oldCookie).expect(401);
    await client.post("/api/refresh").expect(200);
  });

  test("la base ne contient pas le refresh token en clair", async () => {
    await registerAndLogin(EMAIL);
    const { refreshToken } = await prisma.session.findFirst();
    expect(refreshToken).toMatch(/^[0-9a-f]{64}$/);
  });

  test("logout ne ferme que la session courante", async () => {
    const { client } = await registerAndLogin(EMAIL);
    const other = createClient();
    await other.post("/api/login").send({ email: EMAIL, password: PASSWORD }).expect(200);

    await client.post("/api/logout").expect(200);
    await client.post("/api/refresh").expect(401);
    await other.post("/api/refresh").expect(200);
  });

  test("on ne peut révoquer que ses propres sessions", async () => {
    const jean = await registerAndLogin(EMAIL);
    const eve = await registerAndLogin("eve@example.com");
    const list = await jean.client.get("/api/getAllSection").set(jean.auth).expect(200);
    const [{ id }] = list.body.response;

    await eve.client.delete(`/api/revokeSection/${id}`).set(eve.auth).expect(404);
    await jean.client.delete(`/api/revokeSection/${id}`).set(jean.auth).expect(200);
    await jean.client.delete("/api/revokeAllSection").set(jean.auth).expect(200);
    expect(await prisma.session.count()).toBe(1);
  });
});

describe("double authentification", () => {
  async function enable2FA() {
    const session = await registerAndLogin(EMAIL);
    const { client, auth } = session;
    const { secret } = (await client.post("/api/2fa/setup").set(auth).expect(200)).body;
    const code = await generate({ secret });
    await client.post("/api/2fa/verify").set(auth).send({ code }).expect(200);
    return { ...session, secret };
  }

  const wrongCode = async (secret) =>
    (await generate({ secret })) === "123456" ? "654321" : "123456";

  test("exige le code à la connexion puis ouvre une vraie session", async () => {
    const { secret } = await enable2FA();
    const client = createClient();
    const login = await client.post("/api/login").send({ email: EMAIL, password: PASSWORD });
    const { mfaToken } = login.body;
    expect(login.body).toMatchObject({ requires2FA: true });
    expect(login.body).not.toHaveProperty("accessToken");

    await client.get("/api/profileUser").set("Authorization", `Bearer ${mfaToken}`).expect(401);
    const verify = (code) => client.post("/api/2fa/verify").send({ code, mfaToken });
    await verify(await wrongCode(secret)).expect(400);
    const { body } = await verify(await generate({ secret })).expect(200);
    expect(body.accessToken).toBeDefined();
    await client.post("/api/refresh").expect(200);
  });

  test("bloque les essais par compte, même depuis des IP différentes", async () => {
    const { secret } = await enable2FA();
    const { body } = await createClient()
      .post("/api/login")
      .send({ email: EMAIL, password: PASSWORD });
    const code = await wrongCode(secret);
    const verify = () =>
      createClient().post("/api/2fa/verify").send({ code, mfaToken: body.mfaToken });

    for (let i = 0; i < 5; i += 1) await verify().expect(400);
    await verify().expect(429);
  });

  test("refuse l'activation et la désactivation sans connexion ou avec un mauvais code", async () => {
    const { client, auth, secret } = await enable2FA();
    await createClient().post("/api/2fa/verify").send({ code: "123456" }).expect(401);
    await createClient().post("/api/2fa/disable").send({ code: "123456" }).expect(401);
    await client.post("/api/2fa/setup").set(auth).expect(400);
    const disable = (code) => client.post("/api/2fa/disable").set(auth).send({ code });
    await disable(await wrongCode(secret)).expect(400);
    await disable(await generate({ secret })).expect(200);
  });
});

describe("profil", () => {
  test("met à jour un champ sans toucher au reste", async () => {
    const { client, auth } = await registerAndLogin(EMAIL);
    await client.post("/api/updateProfile").set(auth).send({ lastname: "Dupont" }).expect(200);
    const { body } = await client.get("/api/profileUser").set(auth).expect(200);
    expect(body.user).toMatchObject({ email: EMAIL, firstname: "Jean", lastname: "Dupont" });
    await client.post("/api/login").send({ email: EMAIL, password: PASSWORD }).expect(200);
  });

  test("exige le mot de passe actuel pour changer l'email ou le mot de passe", async () => {
    const { client, auth } = await registerAndLogin(EMAIL);
    const update = (data) => client.post("/api/updateProfile").set(auth).send(data);

    await update({ password: "Changed123" }).expect(400);
    await update({ email: "new@example.com", currentPassword: "Wrong123" }).expect(400);
    await update({
      email: "new@example.com",
      password: "Changed123",
      currentPassword: PASSWORD,
    }).expect(200);

    const user = await prisma.user.findUnique({ where: { email: "new@example.com" } });
    expect(user.isVerified).toBe(false);
    await client.post("/api/refresh").expect(200); // la session courante est conservée
  });
});
