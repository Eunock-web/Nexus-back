# URI de Redirection OAuth

Les routes OAuth sont montées sous `/api/Oauth` dans `src/app.js`.

```env
GITHUB_REDIRECT_URI=http://localhost:5173/api/Oauth/github/callback
GOOGLE_REDIRECT_URI=http://localhost:5173/api/Oauth/google/callback
```

L'URI pointe vers le **front** : sa page `/api/Oauth/<provider>/callback` reçoit `code` et `state`, puis les transmet à la route du même nom sur l'API.

L'URI doit correspondre **exactement** (protocole, domaine, port, chemin) à celle déclarée chez le provider :

- GitHub : https://github.com/settings/developers, champ « Authorization callback URL »
- Google : console Google Cloud, champ « URI de redirection autorisés »

La connexion doit commencer par `/api/Oauth/github/redirect` ou `/api/Oauth/google/redirect` : cette route pose le cookie `state` que le callback vérifie. Un appel direct au callback est refusé (400).

En production, remplacez `http://localhost:5173` par le domaine du front en HTTPS. Le front et l'API doivent partager le même domaine principal (par exemple `app.exemple.com` et `api.exemple.com`) : sinon le navigateur n'envoie ni le cookie `state` ni celui du refresh token.
