# DealPulse Frontend

Premium AI Price Monitoring &amp; Analytics dashboard built with **Vite**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

## Tech Stack

| Tool | Purpose |
|------|---------|
| [Vite](https://vitejs.dev) | Development server &amp; build tool |
| [React 19](https://react.dev) | UI framework |
| [TypeScript](https://www.typescriptlang.org) | Type safety |
| [Tailwind CSS v4](https://tailwindcss.com) | Utility-first styling |
| [TanStack Query](https://tanstack.com/query) | Server state &amp; data fetching |
| [Zustand](https://github.com/pmndrs/zustand) | Client state management |
| [Lucide React](https://lucide.dev) | Icons |
| [Radix Slot](https://www.radix-ui.com/primitives) | Polymorphic component primitive |
| [class-variance-authority](https://cva.style) | Component variant logic |

## Getting Started

### Prerequisites

- Node.js 20+
- npm (or your preferred package manager)

### Install

```bash
npm install
```

### Development

Start the Vite dev server (defaults to port 3000):

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

The app hot-reloads as you edit files under `src/`.

### Build

```bash
npm run build
```

Runs TypeScript type-checking followed by a production Vite build. Output goes to `dist/`.

### Preview

Preview the production build locally:

```bash
npm run preview
```

### Lint

```bash
npm run lint
```

Runs ESLint with the TypeScript + React plugins configuration.

## Project Structure

```
frontend/
├── index.html            # Entry point HTML (SEO meta, fonts, theme script)
├── vite.config.ts        # Vite configuration + path aliases
├── tsconfig.json         # TypeScript configuration
├── eslint.config.mjs     # ESLint flat config (React + TypeScript)
├── postcss.config.mjs    # PostCSS (Tailwind v4 via @tailwindcss/postcss)
├── package.json
└── src/
    ├── main.tsx          # React entry point
    ├── App.tsx           # Root component (providers, layout)
    ├── globals.css       # Tailwind imports + CSS custom properties
    ├── vite-env.d.ts     # Vite client type declarations
    ├── pages/
    │   └── Home.tsx      # Home page
    ├── components/
    │   ├── dashboard/    # ProductDashboard, SparklineChart
    │   ├── ui/           # Badge, Button, Card, FeedbackPanel, Input
    │   ├── navbar.tsx
    │   ├── footer.tsx
    │   ├── hero-alert-signup.tsx
    │   ├── price-alert-button.tsx
    │   ├── price-alert-modal.tsx
    │   ├── error-boundary.tsx
    │   ├── skip-link.tsx
    │   └── theme-watcher.tsx
    ├── lib/              # Utilities, constants, formatting, mock data
    ├── providers/        # TanStack Query provider
    ├── services/         # API clients (alerts, products)
    └── stores/           # Zustand UI store (theme, mobile menu)
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_URL` | `http://localhost:4000` | Backend API base URL |

Create a `.env` file in the `frontend/` directory to override defaults:

```env
VITE_API_URL=http://localhost:4000
```

> Variables must be prefixed with `VITE_` to be exposed to the client.

## Path Aliases

`@/` maps to `./src/`, so you can import like:

```ts
import { Button } from '@/components/ui/button';
import { API_BASE_URL } from '@/lib/api-config';
```

## Backend Integration

The frontend communicates with the NestJS backend at the configured `VITE_API_URL`. For full functionality:

1. Start the backend: `cd ../backend && npm run start:dev`
2. Seed the database: `npm run db:seed` (from `backend/`)
3. Ensure `VITE_API_URL` points to the running backend

When the API is unavailable, the app gracefully falls back to local mock data.
