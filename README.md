# TP - CHAT

TP - CHAT est une application de messagerie privée en temps réel. Le frontend React est servi par Vite; le backend Express expose l’API et Socket.IO. Les comptes, conversations, messages et fichiers sont stockés dans une base SQLite locale.

## Fonctionnalités

- Inscription, connexion, déconnexion et gestion de session
- Recherche de contacts et conversations privées entre deux utilisateurs
- Envoi de messages texte de 1 à 2 000 caractères
- Accusés de statut : envoyé, reçu par l’appareil du destinataire et lu
- Indicateurs de présence, de dernière activité et de saisie, y compris dans la liste des conversations
- Sélecteur d’émojis avec recherche et catégories
- Envoi de pièces jointes jusqu’à 10 Mio par fichier
- Aperçu intégré des images JPEG/PNG/GIF/WebP, PDF, audio MPEG/OGG/WAV/WebM, vidéo MP4/WebM et fichiers texte/CSV pris en charge par le navigateur
- Notifications du navigateur et son configurables
- Profil modifiable, changement de mot de passe et suppression de compte

Les fichiers sont conservés dans SQLite. Les aperçus intégrés sont disponibles pour certains types MIME; les autres fichiers peuvent être téléchargés.

## Technologies

- Node.js et npm
- React 19, Vite 8 et JavaScript
- Express 5 et Socket.IO 4
- SQLite avec `better-sqlite3`
- Sessions HTTP avec `express-session`; mots de passe hachés avec `bcryptjs`

Vite 8 demande Node.js 20.19 ou plus récent dans la branche 20, ou Node.js 22.12 ou plus récent.

## Installation (Windows / PowerShell)

Depuis la racine du projet :

```powershell
npm install
npm install --prefix backend
Copy-Item .env.example backend/.env
```

Si `backend/.env` existe déjà, ne le remplacez pas : vérifiez plutôt ses valeurs. Le fichier `.env.example` est un modèle; changez `SESSION_SECRET` avant toute utilisation partagée. Il ne faut pas publier le fichier `.env`.

## Configuration du backend

Le backend lit `backend/.env` lorsqu’il est lancé avec les scripts npm de ce projet. Les valeurs du modèle sont :

| Variable | Valeur du modèle | Rôle |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Interface réseau d’écoute du backend |
| `PORT` | `3000` | Port HTTP et Socket.IO |
| `SESSION_SECRET` | `change-this-secret-before-use` | Clé de signature des sessions; à remplacer |
| `DATABASE_PATH` | `./database/chat.db` | Chemin SQLite, relatif au dossier `backend` |
| `CORS_ORIGIN` | `http://localhost:5173` | Origine frontend autorisée |

Le backend utilise aussi ces valeurs par défaut si elles ne sont pas définies : `HOST=0.0.0.0`, `PORT=3000`, `CORS_ORIGIN=http://localhost:5173`. En revanche, le secret de session par défaut du code est réservé au développement.

## Lancer l’application en local

Ouvrez deux terminaux à la racine du projet et laissez les deux processus actifs.

Terminal 1 — backend :

```powershell
npm run dev:backend
```

Terminal 2 — frontend :

```powershell
npm run dev
```

Ouvrez [http://localhost:5173](http://localhost:5173). Vite utilise le port 5173 par défaut et transmet `/api` et `/socket.io` au backend sur `localhost:3000`. Ces deux cibles sont définies dans `vite.config.js`; si vous changez le port du backend, mettez aussi à jour cette configuration. Avec `strictPort`, Vite s’arrête si le port 5173 est déjà occupé au lieu d’en choisir un autre. L’API de santé est disponible sur [http://localhost:3000/api/health](http://localhost:3000/api/health).

## Utiliser un autre appareil du réseau local

Lancez le frontend et le backend sur le même ordinateur. Remplacez `CORS_ORIGIN` dans `backend/.env` par l’origine utilisée sur l’autre appareil, avec l’adresse IP locale de l’ordinateur serveur. Par exemple :

```dotenv
CORS_ORIGIN=http://192.168.1.20:5173
```

Redémarrez le backend après cette modification, puis ouvrez `http://192.168.1.20:5173` depuis l’autre appareil. Remplacez cette IP d’exemple par l’adresse réelle affichée par `ipconfig`. Le backend accepte une seule origine CORS à la fois; remettez `http://localhost:5173` si vous revenez à l’usage local habituel. Autorisez le port 5173 dans le pare-feu du réseau local si nécessaire. La configuration Vite actuelle relaie les requêtes vers un backend sur le même ordinateur (`localhost:3000`); elle ne relaie pas vers un backend installé sur une autre machine.

## Données locales

Par défaut, la base est créée au démarrage dans `backend/database/chat.db`. SQLite crée et met à jour automatiquement les tables suivantes :

- `users` : comptes, mots de passe hachés, profils et dernière activité
- `conversations` : conversations privées
- `conversation_participants` : membres des conversations
- `messages` : contenu, date d’envoi et états de réception/lecture
- `message_attachments` : nom, type MIME, taille et contenu binaire des fichiers

Les clés étrangères sont activées et les requêtes utilisent des paramètres. La base locale peut contenir des données personnelles et des conversations réelles. Le fichier `chat.db` est ignoré par Git; ne le publiez pas et faites-en une copie de sauvegarde si vous souhaitez conserver ces données.

## Commandes disponibles

À la racine du projet :

| Commande | Action |
| --- | --- |
| `npm run dev` | Lance Vite en développement |
| `npm run dev:backend` | Lance Express/Socket.IO avec Nodemon |
| `npm run start:backend` | Lance le backend avec Node.js |
| `npm run lint` | Vérifie le code frontend avec ESLint |
| `npm run build` | Génère le frontend dans `dist/` |
| `npm run preview` | Sert localement le build Vite |

`npm run preview` ne démarre pas le backend. En mode production, les URL API et Socket.IO pointent par défaut vers le même hôte que la page, sur le port 3000. Les variables de build `VITE_API_URL` et `VITE_SOCKET_URL` permettent de les remplacer. Configurez également `CORS_ORIGIN` du backend avec l’origine exacte du frontend.

## Limites de déploiement

La configuration actuelle vise le développement et l’usage local : `express-session` utilise son stockage mémoire par défaut et le cookie de session a `secure: false`. Pour une exposition publique, prévoyez HTTPS, un stockage de sessions persistant et une configuration sécurisée des cookies et du secret de session.

## API principale

Les routes métier exigent une session authentifiée, sauf l’inscription, la connexion et `GET /api/health`.

| Méthode | Route | Action |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Créer un compte |
| `POST` | `/api/auth/login` | Ouvrir une session |
| `POST` | `/api/auth/logout` | Fermer la session |
| `GET` | `/api/auth/me` | Lire le compte connecté |
| `PATCH` | `/api/auth/password` | Changer le mot de passe |
| `GET` | `/api/users?search=…` | Rechercher des utilisateurs |
| `PATCH` / `DELETE` | `/api/users/me` | Modifier le profil / supprimer le compte |
| `GET` | `/api/conversations` | Lister les conversations |
| `POST` | `/api/conversations/with/:userId` | Ouvrir ou créer une conversation privée |
| `GET` | `/api/conversations/:id/messages` | Charger l’historique (30 messages par défaut, jusqu’à 100) |
| `POST` | `/api/conversations/:id/files` | Envoyer un fichier (10 Mio maximum) |
| `GET` | `/api/conversations/:id/files/:attachmentId` | Télécharger un fichier; `?preview=1` demande un aperçu en ligne si son type le permet |

Les événements Socket.IO gèrent les messages en direct, la présence, la saisie et les accusés. La spécification OpenAPI partielle des pièces jointes se trouve dans `backend/openapi.yaml`.
