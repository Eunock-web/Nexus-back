import argon2 from "argon2";

// Empreinte factice : la vérification prend le même temps quand le compte n'existe pas
const dummyHash = await argon2.hash("nexus-dummy-password");

export async function hashPassword(password) {
  return argon2.hash(password);
}

/** `hash` peut être nul (compte inconnu ou créé via OAuth) : le résultat est alors toujours faux. */
export async function verifyPassword(hash, password) {
  const matches = await argon2.verify(hash ?? dummyHash, password);
  return Boolean(hash) && matches;
}
