# Nexus Backend

API Express 5 et Prisma (PostgreSQL) : comptes, 2FA, OAuth Google et GitHub, espaces de travail, projets, sprints et tâches.

## Démarrage

```bash
npm install
cp .env.example .env   # puis renseigner DATABASE_URL et JWT_SECRET
npm run db:generate
npm run db:deploy
npm run dev
```

La documentation Swagger est servie sur `http://localhost:3000/api-docs`. Les guides sont dans [`md/`](md/INDEX.md).

## Tests et qualité

Les tests vident les tables : ils demandent une base dédiée dont le nom contient `test`.

```bash
export TEST_DATABASE_URL=postgresql://user:password@localhost:5432/nexus_test
DATABASE_URL=$TEST_DATABASE_URL npm run db:deploy
npm test
npm run lint
```

## Mise à jour d'une base existante

`20261224090000_sync_project_sprint_task` ajoute les tables et colonnes qui manquaient aux migrations. Si votre base les a déjà reçues avec `db push`, marquez-la comme appliquée avant `npm run db:deploy` :

```bash
npx prisma migrate resolve --applied 20261224090000_sync_project_sprint_task
```

`20261224090100_harden_auth_and_indexes` supprime les sessions et les codes en cours : les utilisateurs devront se reconnecter.

La connexion par mot de passe est refusée tant que l'email n'est pas vérifié. Les comptes existants non vérifiés doivent demander un code avec `POST /api/resend-verification`, ou passer par « mot de passe oublié ».
