# URI de Redirection OAuth

Les routes OAuth sont montées sous `/api/Oauth` dans `src/app.js`.

```env
GITHUB_REDIRECT_URI=http://localhost:3000/api/Oauth/github/callback
GOOGLE_REDIRECT_URI=http://localhost:3000/api/Oauth/google/callback
```

L'URI doit correspondre **exactement** (protocole, domaine, port, chemin) à celle déclarée chez le provider :

- GitHub : https://github.com/settings/developers, champ « Authorization callback URL »
- Google : console Google Cloud, champ « URI de redirection autorisés »

La connexion doit commencer par `/api/Oauth/github/redirect` ou `/api/Oauth/google/redirect` : cette route pose le cookie `state` que le callback vérifie. Un appel direct au callback est refusé (400).

En production, remplacez `http://localhost:3000` par le domaine de l'API en HTTPS.
