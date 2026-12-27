# Installation du routeur IA gratuit

## 1. Créer le Worker
Dans le dépôt, ouvre le dossier `cloudflare/neural-router`. Depuis un environnement avec Node.js :

```bash
npm init -y
npm install --save-dev wrangler typescript
npx wrangler login
npx wrangler deploy
```

Le Worker utilise directement le binding Cloudflare Workers AI déclaré dans `wrangler.toml`.

## 2. Ajouter les clés des fournisseurs de secours
Crée une clé Gemini dans Google AI Studio et une clé Groq dans la console Groq, puis exécute :

```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GROQ_API_KEY
```

Les clés sont stockées côté Cloudflare, jamais dans le dépôt GitHub ni dans le navigateur. Les fournisseurs sont facultatifs : le routeur ignore ceux dont la clé n'est pas configurée.

## 3. Connecter le site
Dans les variables d'environnement du build GitHub Pages, ajoute :

```
VITE_KENNETH_AI_ROUTER_URL=https://kenneth-ai-neural-router.<ton-compte>.workers.dev
```

Relance ensuite le workflow de déploiement du site. Ne mets jamais les clés Gemini ou Groq dans les variables `VITE_*` : elles seraient visibles publiquement.

## 4. Sécuriser avant une utilisation publique
Le CORS limite les navigateurs, mais ne protège pas contre les appels directs par script. Avant de rendre le Worker public, configure une règle Cloudflare de limitation de débit sur `/v1/chat/completions` et ajoute une authentification adaptée à ton application. N'utilise pas un jeton partagé intégré au JavaScript public : il serait récupérable par les visiteurs.

## Fonctionnement
Ordre de secours : Cloudflare Workers AI → Gemini → Groq. Le passage au fournisseur suivant est déclenché notamment par une limite de quota (HTTP 429), un délai dépassé ou une panne serveur. Le routeur ne peut pas garantir un quota disponible, et le système n'est pas illimité. Vérifie les limites et les conditions de chaque compte avant utilisation.
