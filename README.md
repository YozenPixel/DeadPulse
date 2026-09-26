# DealPulse

**Plateforme de Surveillance des Prix et d'Alertes E-Commerce**

DealPulse agrège les historiques de prix, calcule les tendances de marché et notifie automatiquement les utilisateurs dès qu'un produit atteint leur prix cible. Construit en monorepo TypeScript avec un frontend moderne (Vite + React 19) et une API robuste (NestJS 11 + Prisma 7 + PostgreSQL 16).

---

## Fonctionnalités Principales

- **Suivi et Historique des Prix** — Consultation des évolutions de prix dans le temps avec calcul automatique de tendance (hausse/baisse en pourcentage).
- **Moteur d'Alertes Personnalisées** — Définition de seuils de prix cibles par produit avec moteur d'évaluation automatique et dispatch de notifications (simulées via `MailerService` avec journal d'audit).
- **Pipeline d'Ingestion & Scraping** — Endpoint d'ingestion par lots (`POST /products/ingest`) et connecteur crawler (Playwright) déclenchant immédiatement la réévaluation des alertes en cas de baisse.
- **Tableau de Bord Réactif** — Interface avec recherche instantanée, mode sombre/clair, graphiques sparkline SVG accessibles et état serveur synchronisé via TanStack Query.
- **Sécurité & Résilience** — En-têtes HTTP de sécurité (`helmet`), protection contre le brute-force (`@nestjs/throttler`), validation stricte des DTOs et validation de configuration au démarrage.
- **Performance & Observabilité** — Pagination serveur (`page`/`limit`), filtrage en base de données, cache en mémoire et intercepteur de latence/journalisation HTTP.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  Frontend (Vite + React 19)             │
│   Tailwind CSS v4 · TanStack Query · Lucide React       │
└────────────────────────────┬────────────────────────────┘
                             │ HTTP REST
┌────────────────────────────▼────────────────────────────┐
│                  API Backend (NestJS 11)                │
│   Rate Limiting (Throttler) · Helmet · ValidationPipe   │
│   Logging Interceptor · AllExceptionsFilter             │
└─────────────┬─────────────────────────────┬─────────────┘
              │                             │
              ▼                             ▼
┌───────────────────────────┐ ┌───────────────────────────┐
│     PostgreSQL 16         │ │   Moteur de Notification  │
│  Prisma ORM (Indexes/Rel) │ │   Evaluation & Mailer     │
└───────────────────────────┘ └───────────────────────────┘
```

### Services du Monorepo

| Dossier | Rôle & Technologies |
|---|---|
| [`frontend/`](file:///c:/Projects/DeadPulse/frontend) | Application web SPA (React 19, Vite, Tailwind CSS v4, TanStack Query, Vitest). |
| [`backend/`](file:///c:/Projects/DeadPulse/backend) | API REST complète (NestJS 11, Prisma 7, Throttler, Helmet, Jest). |
| [`crawler-service/`](file:///c:/Projects/DeadPulse/crawler-service) | Service de scraping automatisé (Playwright) connecté à l'API d'ingestion. |
| [`infrastructure/`](file:///c:/Projects/DeadPulse/infrastructure) | Configuration Docker Compose pour PostgreSQL 16 avec healthcheck et persistance. |

---

## Pour Commencer

### Prérequis

- **Node.js** 20+ (avec npm)
- **Docker** et Docker Compose (pour PostgreSQL)
- **Git**

### Installation

```bash
# Installer toutes les dépendances de tous les workspaces en une seule commande
npm install
```

### Configuration des Variables d'Environnement

Dans `backend/` :
```bash
cp backend/.env.example backend/.env
```

Contenu par défaut :
```env
DATABASE_URL="postgresql://user:password@localhost:5432/dealpulse?schema=public"
PORT=4000
CORS_ORIGIN=http://localhost:3000,http://localhost:5173
```

*(Optionnel)* Dans `frontend/` :
```env
VITE_API_URL=http://localhost:4000
```

---

## Démarrage Rapide

### 1. Démarrer la Base de Données

```bash
# Démarrer le conteneur PostgreSQL
npm run db:up

# Appliquer le schéma Prisma et insérer les données d'exemple (seed)
npm run db:setup
```

### 2. Démarrer le Backend

```bash
npm run start:backend
```
L'API écoute sur `http://localhost:4000`.

### 3. Démarrer le Frontend

```bash
npm run start:frontend
```
L'application web s'ouvre sur `http://localhost:3000`.

---

## Référence de l'API REST

### Produits (`/products`)

| Méthode | Endpoint | Description | Paramètres de requête |
|---|---|---|---|
| `GET` | `/products` | Liste paginée des produits avec historique de prix | `page`, `limit`, `search`, `category` |
| `GET` | `/products/:id` | Détails d'un produit par son identifiant | - |
| `POST` | `/products/ingest` | Ingestion par lots de prix de produits | Corps JSON : `Array<{ sku, name, price, date? }>` |
| `POST` | `/products/:id/prices` | Enregistre un nouveau prix et vérifie les alertes | Corps JSON : `{ price: number }` |

### Alertes de Prix (`/alerts`)

| Méthode | Endpoint | Description | Paramètres |
|---|---|---|---|
| `POST` | `/alerts` | Enregistre une nouvelle alerte de prix | Corps JSON : `{ email, productId, productName, targetPrice? }` |
| `GET` | `/alerts` | Liste les alertes enregistrées | Optionnel : `?email=...` |
| `POST` | `/alerts/check` | Déclenche l'évaluation des alertes actives | Optionnel : `{ productId?: number }` |
| `GET` | `/alerts/history` | Consulte l'historique des notifications envoyées | Optionnel : `?email=...` |

---

## Tests et Assurance Qualité

Le projet intègre une suite de tests automatisés couvrant le backend et le frontend :

```bash
# Exécuter tous les tests du monorepo
npm test

# Exécuter uniquement les tests backend (Jest)
npm run test:backend

# Exécuter uniquement les tests frontend (Vitest)
npm run test:frontend

# Vérification du typage et du linting
npm run lint:all
```

---

## Roadmap

- [ ] Support d'authentification utilisateur (JWT / OAuth2).
- [ ] Connecteur d'envoi d'emails réel (Resend, SendGrid ou SMTP).
- [ ] Webhook de notification (Discord, Slack, Telegram).
- [ ] Planificateur de tâches intégré (`@nestjs/schedule`) pour ingestion récurrente.
