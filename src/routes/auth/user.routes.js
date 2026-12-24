import { Router } from "express";
import {
  emailLimiter,
  loginLimiter,
  otpLimiter,
  passwordResetLimiter,
  registerLimiter,
  twoFactorLimiter,
} from "#config/rate-limiters";
import { OtpController } from "#controllers/auth/otp.controller";
import { UserController } from "#controllers/auth/user.controller";
import { isAuth, isAuthUnlessMfa } from "#middlewares/auth.middleware";

const router = Router();

/**
 * @swagger
 * /register:
 *   post:
 *     tags:
 *       - Authentification
 *     summary: Inscription d'un nouvel utilisateur
 *     description: Crée un nouveau compte utilisateur et envoie un code OTP par email pour validation
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "user@example.com"
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "SecurePass123"
 *                 description: "Minimum 8 caractères, 1 majuscule, 1 minuscule, 1 chiffre"
 *               firstname:
 *                 type: string
 *                 example: "Jean"
 *               lastname:
 *                 type: string
 *                 example: "Dupont"
 *               avatarUrl:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Inscription réussie, code OTP envoyé par email
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 response:
 *                   type: string
 *                   example: "Inscription éffectué avec succes"
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         description: Données invalides ou email déjà utilisé
 *       429:
 *         description: Trop de tentatives, réessayez plus tard
 *       500:
 *         description: Erreur serveur
 */
router.post("/register", registerLimiter, UserController.register);

/**
 * @swagger
 * /login:
 *   post:
 *     tags:
 *       - Authentification
 *     summary: Connexion utilisateur
 *     description: Authentifie un utilisateur et retourne un JWT accessToken. Si 2FA activé, retourne un mfaToken temporaire
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "user@example.com"
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "SecurePass123"
 *     responses:
 *       200:
 *         description: Connexion réussie
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Connexion réussie"
 *                 accessToken:
 *                   type: string
 *                   example: "eyJhbGciOiJIUzI1NiIs..."
 *       401:
 *         description: Identifiants invalides
 *       403:
 *         description: Email non vérifié (details.code vaut EMAIL_NOT_VERIFIED)
 *       429:
 *         description: Trop de tentatives, réessayez plus tard
 */
router.post("/login", loginLimiter, UserController.login);

/**
 * @swagger
 * /verify-email:
 *   post:
 *     tags:
 *       - Authentification
 *     summary: Vérifier l'email avec un code OTP
 *     description: Valide le code OTP envoyé à l'email lors de l'inscription
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - code
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "user@example.com"
 *               code:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Email vérifié avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Votre compte a été validé avec succès."
 *       400:
 *         description: Code invalide ou expiré
 */
router.post("/verify-email", otpLimiter, OtpController.verifyEmail);

/**
 * @swagger
 * /resend-verification:
 *   post:
 *     tags:
 *       - Authentification
 *     summary: Renvoyer le code de validation de l'email
 *     description: La réponse est identique que le compte existe ou non
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "user@example.com"
 *     responses:
 *       200:
 *         description: Demande prise en compte
 *       429:
 *         description: Trop de tentatives
 */
router.post("/resend-verification", emailLimiter, OtpController.resendVerification);

/**
 * @swagger
 * /forgot-password:
 *   post:
 *     tags:
 *       - Récupération de mot de passe
 *     summary: Demander un lien de réinitialisation de mot de passe
 *     description: Envoie un lien de réinitialisation par email (ne révèle pas si l'email existe)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "user@example.com"
 *     responses:
 *       200:
 *         description: Email envoyé (sécurité par obscurité)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 response:
 *                   type: string
 *                   example: "Si cet email existe, un lien a été envoyé."
 */
router.post("/forgot-password", emailLimiter, UserController.forgotPassword);

/**
 * @swagger
 * /reset-password/{token}:
 *   get:
 *     tags:
 *       - Récupération de mot de passe
 *     summary: Vérifier le token de réinitialisation
 *     description: Valide le token du lien de réinitialisation reçu par email
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *         description: Token unique du lien de réinitialisation
 *     responses:
 *       200:
 *         description: Token valide
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 response:
 *                   type: string
 *                   example: "Token valide."
 *                 email:
 *                   type: string
 *                   format: email
 *       404:
 *         description: Token invalide ou déjà utilisé
 *       410:
 *         description: Token expiré
 */
router.get("/reset-password/:token", passwordResetLimiter, UserController.verifyResetToken);

/**
 * @swagger
 * /update-password:
 *   post:
 *     tags:
 *       - Récupération de mot de passe
 *     summary: Mettre à jour le mot de passe
 *     description: Change le mot de passe après validation du token de réinitialisation
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - password
 *             properties:
 *               token:
 *                 type: string
 *                 description: Token reçu dans le lien de réinitialisation
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "NewSecurePass123"
 *     responses:
 *       200:
 *         description: Mot de passe mis à jour avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 response:
 *                   type: string
 *                   example: "Mot de passe mis à jour avec succès"
 *       400:
 *         description: Données invalides
 *       404:
 *         description: Lien invalide ou déjà utilisé
 *       410:
 *         description: Lien expiré
 */
router.post("/update-password", passwordResetLimiter, UserController.updatePassword);

/**
 * @swagger
 * /refresh:
 *   post:
 *     tags:
 *       - Authentification
 *     summary: Rafraîchir le token d'accès
 *     description: Utilise le refresh token pour générer un nouvel access token (rotation de session)
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Nouveau token généré avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken:
 *                   type: string
 *                   example: "eyJhbGciOiJIUzI1NiIs..."
 *       401:
 *         description: Non authentifié ou session expirée
 */
router.post("/refresh", UserController.refresh);

/**
 * @swagger
 * /logout:
 *   post:
 *     tags:
 *       - Authentification
 *     summary: Déconnexion utilisateur
 *     description: Supprime la session et révoque les tokens
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Déconnexion réussie
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 response:
 *                   type: string
 *                   example: "Deconnexion réussie"
 *       500:
 *         description: Erreur lors de la déconnexion
 */
router.post("/logout", UserController.logout);
// Conservé pour les clients existants
router.get("/logout", UserController.logout);

/**
 * @swagger
 * /2fa/setup:
 *   post:
 *     tags:
 *       - Authentification à Deux Facteurs (2FA)
 *     summary: Configurer 2FA - Générer le secret QR Code
 *     description: Génère un secret TOTP et une URL QR Code pour configurer l'authentification 2FA
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Secret généré avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 secret:
 *                   type: string
 *                   example: "JBSWY3DPEBLW64TMMQ======"
 *                 otpauthUrl:
 *                   type: string
 *                   example: "otpauth://totp/Nexus:user@example.com?secret=JBSWY3DPEBLW64TMMQ======&issuer=Nexus"
 *       401:
 *         description: Non authentifié
 *       500:
 *         description: Erreur lors de la génération
 */
router.post("/2fa/setup", isAuth, OtpController.setupTwoFactor);

/**
 * @swagger
 * /2fa/verify:
 *   post:
 *     tags:
 *       - Authentification à Deux Facteurs (2FA)
 *     summary: Vérifier le code 2FA
 *     description: Valide le code 2FA généré par une app authenticator (Google Authenticator, Authy, etc.)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *             properties:
 *               code:
 *                 type: string
 *                 example: "123456"
 *               mfaToken:
 *                 type: string
 *                 description: Token temporaire reçu lors du login (cas login avec 2FA)
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Code 2FA validé avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Authentification réussie"
 *                 accessToken:
 *                   type: string
 *       400:
 *         description: Code invalide ou expiré
 *       429:
 *         description: Trop de tentatives
 */
router.post("/2fa/verify", isAuthUnlessMfa, twoFactorLimiter, OtpController.verifyTwoFactor);

/**
 * @swagger
 * /2fa/disable:
 *   post:
 *     tags:
 *       - Authentification à Deux Facteurs (2FA)
 *     summary: desactiver la double authentification
 *     description: Demande a l'utilisateur de saisir le code de l'otp lorsqu'il clique sur le bouton de desactivation de la 2FA
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *             properties:
 *               code:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Desactivation avec success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Desactivation réussie"
 *       400:
 *         description: Code invalide ou expiré
 *       429:
 *         description: Trop de tentatives
 */
router.post("/2fa/disable", isAuth, twoFactorLimiter, OtpController.disableTwoFactor);

/**
 * @swagger
 * /profileUser:
 *   get:
 *     tags:
 *       - Profil Utilisateur
 *     summary: Récupérer le profil de l'utilisateur connecté
 *     description: Retourne les informations complètes de l'utilisateur authentifié
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profil utilisateur récupéré avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         description: Non authentifié
 */
router.get("/profileUser", isAuth, UserController.getProfile);

/**
 * @swagger
 * /updateProfile:
 *   post:
 *     tags:
 *       - Profil Utilisateur
 *     summary: Mettre à jour le profil utilisateur
 *     description: Modifie les informations du profil de l'utilisateur connecté
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 description: Requis pour changer l'email ou le mot de passe
 *               firstname:
 *                 type: string
 *                 example: "Jean"
 *               lastname:
 *                 type: string
 *                 example: "Dupont"
 *               avatarUrl:
 *                 type: string
 *                 nullable: true
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Profil mis à jour avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 response:
 *                   type: string
 *                   example: "Profil mis à jour avec succès"
 *       401:
 *         description: Non authentifié
 */
router.post("/updateProfile", isAuth, UserController.updateProfile);

/**
 * @swagger
 * /getAllSection:
 *   get:
 *     tags:
 *       - Sessions
 *     summary: Récupérer toutes les sessions actives
 *     description: Affiche toutes les sessions actives de l'utilisateur connecté
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Sessions récupérées avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 response:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                       userAgent:
 *                         type: string
 *                       ipAddress:
 *                         type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *       401:
 *         description: Non authentifié
 */
router.get("/getAllSection", isAuth, UserController.getSessions);

/**
 * @swagger
 * /revokeSection/{sessionId}:
 *   delete:
 *     tags:
 *       - Sessions
 *     summary: Révoquer une session spécifique
 *     description: Supprime une session active de l'utilisateur connecté
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: Session supprimée avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 response:
 *                   type: string
 *                   example: "Session spécifique supprimée avec succès"
 *       401:
 *         description: Non authentifié
 */
router.delete("/revokeSection/:sessionId", isAuth, UserController.revokeSession);

/**
 * @swagger
 * /revokeAllSection:
 *   delete:
 *     tags:
 *       - Sessions
 *     summary: Révoquer toutes les sessions
 *     description: Supprime TOUTES les sessions actives de l'utilisateur connecté
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Toutes les sessions supprimées avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 response:
 *                   type: string
 *                   example: "Toutes les sessions ont été révoquées"
 *       401:
 *         description: Non authentifié
 */
router.delete("/revokeAllSection", isAuth, UserController.revokeAllSessions);

/**
 * @swagger
 * /:
 *   get:
 *     tags:
 *       - Utilisateurs
 *     summary: Récupérer les utilisateurs visibles
 *     description: Retourne l'utilisateur connecté et les membres de ses espaces de travail
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Liste des utilisateurs récupérée avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 users:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/User'
 *       500:
 *         description: Erreur serveur
 */
router.get("/", isAuth, UserController.getAll);

/**
 * @swagger
 * /{id}:
 *   get:
 *     tags:
 *       - Utilisateurs
 *     summary: Récupérer un utilisateur par ID
 *     description: Retourne les informations d'un utilisateur spécifique
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: Utilisateur trouvé
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       404:
 *         description: Utilisateur non trouvé
 *       500:
 *         description: Erreur serveur
 */
// En dernier, sinon cette route capturerait /profileUser, /getAllSection...
router.get("/:id", isAuth, UserController.getById);

export default router;
