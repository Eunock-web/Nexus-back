/**
 * Retire tous les accès d'un compte dont l'email n'a jamais été vérifié : quelqu'un d'autre
 * a pu l'ouvrir avec cette adresse. À appeler quand le vrai propriétaire de l'email se manifeste.
 */
export async function revokeUnverifiedAccess(tx, userId) {
  await tx.session.deleteMany({ where: { userId } });
  await tx.oAuth.deleteMany({ where: { userId } });
  await tx.user.update({
    where: { id: userId },
    data: { password: null, twoFactorEnable: false, twoFactorSecret: null },
  });
}
