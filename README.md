# DealPulse

**AI-Powered E-Commerce Price Monitoring & Analytics Platform**

DealPulse aggregates prices across millions of products, detects promotions, and predicts price drops using machine learning — so users always buy at the right time. Built as a monorepo with a React frontend, NestJS API layer, and specialized microservices.

---

## Features

- **Real-Time Price Aggregation** — Crawl product prices from supported retailers at scale.
- **AI Price Drop Predictions** — Historical trend analysis forecasts when prices will drop.
- **Personalized Alerts** — Get notified via email when a product hits your target price.
- **Market Analytics** — Competitor pricing, promotion detection, and category-wide intelligence.
- **Live Dashboard** — Real-time WebSocket updates for tracked products.
- **Premium Reports** — Business intelligence and market analysis (Stripe-gated).

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (Vite + React)               │
│  TanStack Query · Zustand · Tailwind CSS · shadcn/ui    │
└────────────────────┬────────────────────────────────────┘
                     │ HTTP / WebSocket
┌────────────────────▼────────────────────────────────────┐
│               Backend API (NestJS)                       │
│  REST · WebSocket · Validation · CORS                   │
└──┬───────────────┬───────────────┬──────────────────────┘
   │               │               │
   ▼               ▼               ▼
┌─────────┐ ┌─────────────┐ ┌───────────────────┐
│ Crawler  │ │  Analytics  │ │  Notification     │
│ Service  │ │  Service    │ │  Service          │
│(Playwright)│ │(AI Engine)  │ │(Email/Push)       │
└─────────┘ └─────────────┘ └───────────────────┘
   │               │               │
   └───────────────┼───────────────┘
                   ▼
┌──────────────────────────────────────┐
│  PostgreSQL · Redis · Elasticsearch  │
└──────────────────────────────────────┘
```

### Services

| Service | Tech | Purpose |
|---------|------|---------|
| `frontend/` | Vite, React 19, TypeScript, Tailwind CSS v4, TanStack Query, Zustand | User dashboard & UI |
| `backend/` | NestJS, Prisma, PostgreSQL, WebSocket | REST API, data layer, real-time |
| `crawler-service/` | TypeScript, Playwright | Distributed web scraping |
| `analytics-service/` | TypeScript | Price prediction, promotion detection, market analysis |
| `notification-service/` | TBD | Email & push notification delivery |

### Infrastructure

| Tool | Purpose |
|------|---------|
| PostgreSQL 16 | Primary database |
| Redis 7 | Caching & pub/sub |
| Elasticsearch 8.11 | Full-text search & analytics |

---

## Tech Stack

### Frontend
- **Framework:** React 19, TypeScript
- **Build Tool:** Vite 6
- **Styling:** Tailwind CSS v4, PostCSS
- **State:** TanStack Query (server), Zustand (client)
- **Routing:** React Router v7
- **Icons:** Lucide React
- **UI Primitives:** Radix Slot, class-variance-authority

### Backend
- **Framework:** NestJS 11
- **ORM:** Prisma 7
- **Validation:** class-validator, class-transformer
- **Real-Time:** WebSocket (`@nestjs/websockets`, `@nestjs/platform-socket.io`)

### Services
- **Crawler:** Playwright 1.61
- **Analytics:** Custom TypeScript engine

---

## Getting Started

### Prerequisites

- **Node.js** 20+ (with npm)
- **Docker** & Docker Compose (for PostgreSQL, Redis, Elasticsearch)
- **Git**

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/dealpulse.git
cd dealpulse

# Install all workspace dependencies
npm install
```

### Environment Setup

The backend requires a `.env` file:

```bash
cp backend/.env.example backend/.env
```

The frontend accepts optional environment via `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:4000
```

### Database

```bash
# Start PostgreSQL, Redis, and Elasticsearch
npm run db:up

# Push Prisma schema and seed data
cd backend && npm run db:push && npm run db:seed && cd ..
```

### Development

Start all services in separate terminals:

```bash
# Terminal 1 — Backend API (port 4000)
npm run start:backend

# Terminal 2 — Frontend (port 3000)
npm run start:frontend
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
npm run build:all
```

---

## Project Structure

```
dealpulse/
├── frontend/                    # Vite + React SPA
│   ├── src/
│   │   ├── components/          # Reusable UI components
│   │   │   ├── dashboard/       # ProductDashboard, SparklineChart
│   │   │   └── ui/              # Badge, Button, Card, Input
│   │   ├── lib/                 # Utilities, constants, mock data
│   │   ├── pages/               # Route page components
│   │   ├── providers/           # TanStack Query provider
│   │   ├── services/            # API client modules
│   │   └── stores/              # Zustand state stores
│   ├── index.html
│   └── vite.config.ts
├── backend/                     # NestJS API
│   ├── src/
│   │   ├── alerts/              # Price alert CRUD + notifications
│   │   ├── products/            # Product CRUD + WebSocket gateway
│   │   ├── users/               # User management
│   │   └── prisma/              # Prisma module & service
│   └── prisma/
│       ├── schema.prisma        # Database schema
│       └── seed.ts              # Seed data
├── crawler-service/             # Playwright-based web scraper
│   └── src/crawler.ts
├── analytics-service/           # AI prediction engine
│   └── src/engine.ts
├── notification-service/        # Alert delivery (stub)
├── infrastructure/              # Docker Compose for data services
│   └── docker-compose.yml
├── package.json                 # Monorepo root (npm workspaces)
└── .gitignore
```

---

## Available Commands

| Command | Description |
|---------|-------------|
| `npm run start:backend` | Start NestJS in dev watch mode |
| `npm run start:frontend` | Start Vite dev server on port 3000 |
| `npm run build:all` | Build all workspaces |
| `npm run db:up` | Start Docker data services |
| `npm run db:down` | Stop Docker data services |
| `npm run db:setup` | Start DB, push schema, seed data |

### Backend-specific

| Command | Description |
|---------|-------------|
| `npm run build` | Compile NestJS |
| `npm run start:dev` | Watch mode development |
| `npm run test` | Run unit tests |
| `npm run test:e2e` | Run end-to-end tests |
| `npm run db:migrate` | Run Prisma migrations |
| `npm run db:seed` | Seed database |

### Frontend-specific

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check + production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |

---

## API Overview

The backend exposes a REST API (port 4000) with WebSocket endpoints for real-time updates.

### Key Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/products` | List products with price history |
| GET | `/products/:id` | Product details |
| POST | `/alerts` | Create a price alert |
| GET | `/alerts` | List alerts by email |
| PATCH | `/alerts/:id` | Update alert target |
| DELETE | `/alerts/:id` | Delete an alert |
| GET | `/users/:id` | User details |

### WebSocket

- **Namespace:** `/products`
- **Events:** `priceUpdate` — real-time price changes for tracked products

---

## Contributing

1. Fork the repository.
2. Create a feature branch: `git checkout -b feat/your-feature`.
3. Commit changes using conventional commits.
4. Push to your fork and submit a pull request.

Please ensure tests pass and linting is clean before submitting.

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
