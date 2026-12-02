2# Fixpenses — Expense Tracking Application

A full-stack expense tracking app built with **Next.js 16** (web) and **React Native + Expo** (iOS & Android), organized as a **Turborepo monorepo**.

## Repository Structure

```
simple_expenses/
├── apps/
│   ├── web/        Next.js 16 web app (App Router, Prisma, Better Auth)
│   └── mobile/     Expo SDK app (React Native, Expo Router, NativeWind)
├── packages/
│   ├── types/      Shared TypeScript types and Zod schemas
│   ├── utils/      Shared utilities (formatCurrency, date helpers, cn)
│   └── api/        REST API client (calls apps/web's /api/v1/ endpoints)
├── Dockerfile
└── docker-compose.yml
```

> **Currency:** 18 currencies supported, AED as default. See [CURRENCY.md](./docs/CURRENCY.md).

---

## Docker (Recommended for Production)

The multi-stage `Dockerfile` produces a minimal ~200 MB runtime image (Node 22 Alpine, standalone Next.js output, non-root user).

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) 24+
- [Docker Compose](https://docs.docker.com/compose/install/) v2+
- A running PostgreSQL instance (external — not included in the compose file)

### 1. Create the root `.env` file

All runtime secrets are read from `.env` at the repo root (picked up automatically by `docker compose`).

```bash
cp .env.example .env   # or create it manually
```

```env
# ── Required ──────────────────────────────────────────────────────────────────
DATABASE_URL=postgresql://user:password@host:5432/fixpenses

BETTER_AUTH_SECRET=your-32-char-secret-here
BETTER_AUTH_URL=https://your-domain.com
NEXT_PUBLIC_BETTER_AUTH_URL=https://your-domain.com

STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRO_MONTHLY_PRICE_ID=price_...
STRIPE_PRO_YEARLY_PRICE_ID=price_...
STRIPE_PREMIUM_MONTHLY_PRICE_ID=price_...
STRIPE_PREMIUM_YEARLY_PRICE_ID=price_...

SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=user@example.com
SMTP_PASS=smtp-password
EMAIL_FROM=noreply@example.com

# ── Optional OAuth ─────────────────────────────────────────────────────────────
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...

# ── Optional cron protection ───────────────────────────────────────────────────
CRON_SECRET=...

# ── Optional: your reverse proxies (see "Deploying behind a reverse proxy") ────
# TRUSTED_PROXIES=172.18.0.0/16
```

### 2. Run with Docker Compose

```bash
# Build the image and start the container
docker compose up --build -d

# View logs
docker compose logs -f web

# Stop the container
docker compose down
```

The app will be available at [http://localhost:3000](http://localhost:3000).  
Health check endpoint: `GET /api/health`

### 3. Run database migrations

After the container is up, run Prisma migrations against your database:

```bash
docker compose exec web node -e "
const { execSync } = require('child_process');
execSync('npx prisma migrate deploy', { stdio: 'inherit', cwd: '/app/apps/web' });
"
```

Or run migrations from your local machine (with `DATABASE_URL` set):

```bash
cd apps/web && npx prisma migrate deploy
```

### Docker commands reference

```bash
# Build the image only (no start)
docker build -t fixpenses-web:latest .

# Run without Compose (pass env vars explicitly)
docker run -d --name fixpenses -p 3000:3000 --env-file .env fixpenses-web:latest

# Tail container logs
docker logs -f fixpenses

# Open a shell in the running container
docker exec -it fixpenses sh

# Stop and remove the container
docker stop fixpenses && docker rm fixpenses

# Remove the built image
docker rmi fixpenses-web:latest

# Rebuild from scratch (no cache)
docker compose build --no-cache
docker compose up -d
```

---

## Deploying behind a reverse proxy

Better Auth rate-limits sign-in, sign-up and password-reset requests per client IP, and `apps/web/proxy.ts` rate-limits `/api/v1` per IP. Both read the IP from `X-Forwarded-For`, so the app must only receive that header from a proxy you control.

- **Vercel:** nothing to do. Vercel overwrites `X-Forwarded-For` with the client's address.
- **Self-hosted (Docker):** don't publish port 3000 to the internet. In `docker-compose.yml`, change `"3000:3000"` to `"127.0.0.1:3000:3000"` (or drop `ports` and put the proxy on the same Docker network). Then make the proxy do one of these:
  - Overwrite `X-Forwarded-For` with the client's address. In nginx: `proxy_set_header X-Forwarded-For $remote_addr;` (not `$proxy_add_x_forwarded_for`, which appends to a value the client may have sent).
  - Or list the proxy in `TRUSTED_PROXIES`, below.

Better Auth only trusts an `X-Forwarded-For` that holds a single address. With anything else, for example a forged value that a proxy appended to, all such requests share one rate-limit bucket. In production that bucket allows 5 sign-in attempts per 15 minutes in total, so one client can lock everybody out of signing in.

`TRUSTED_PROXIES` is a comma-separated list of the IP addresses or CIDR ranges of your proxies and load balancers, for example `TRUSTED_PROXIES=172.18.0.0/16`. Better Auth then reads the header from the right, skips those addresses, and takes the first other one as the client. That is only safe when clients can reach the app only through those proxies, otherwise they can forge the whole header. List the proxies' actual addresses, not a wide range that clients could also be in. Invalid entries are ignored with a warning in the log. When it is unset (the default), no proxy is trusted.

`TRUSTED_PROXIES` doesn't affect `proxy.ts`. Its limiter uses the leftmost `X-Forwarded-For` entry, which a client can choose unless your proxy overwrites the header, so overwriting it is the safer option.

---

## Local Development

### Prerequisites

- Node.js 22+
- PostgreSQL (local or remote)

### Web App

```bash
# Install all dependencies (from repo root)
npm install

# Create env file
cp apps/web/.env.example apps/web/.env.local  # then fill in values

# Apply database migrations
cd apps/web && npx prisma migrate dev

# Start web development server (from repo root)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment Variables (Web)

Create `apps/web/.env.local`:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/fixpenses

BETTER_AUTH_SECRET=your-32-char-secret-here
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:3000

STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRO_MONTHLY_PRICE_ID=price_...
STRIPE_PRO_YEARLY_PRICE_ID=price_...
STRIPE_PREMIUM_MONTHLY_PRICE_ID=price_...
STRIPE_PREMIUM_YEARLY_PRICE_ID=price_...

SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=noreply@localhost

# Optional
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
CRON_SECRET=...
```

### Prisma commands

```bash
cd apps/web

# Apply pending migrations (development)
npx prisma migrate dev --name <description>

# Apply migrations (production / CI)
npx prisma migrate deploy

# Regenerate the Prisma client
npx prisma generate

# Open Prisma Studio
npx prisma studio
```

### End-to-end tests

Playwright tests live in `apps/web/e2e/`. From `apps/web/`:

```bash
npx playwright test                 # everything
npx playwright test --project=api   # only the REST API (v1) tests
```

Playwright starts `npm run dev` itself unless a server is already running. To test a server you started yourself, point the tests at it with `PLAYWRIGHT_BASE_URL=http://localhost:3002`.

The tests create their own users through the `/api/test-utils/*` routes (`seed-user`, `ban-user`, `rate-limit`). Those routes can create admin users and ban accounts, so they answer 404 unless the server has `ENABLE_TEST_UTILS=1`, and 403 whenever `NODE_ENV=production`. A server that Playwright starts gets the flag from `playwright.config.ts`. For one you start yourself, add it to `apps/web/.env.local` (the root `.env` for `npm run dev:docker`):

```env
ENABLE_TEST_UTILS=1
```

Don't set it on a server other people can reach.

---

## Mobile App (iOS & Android)

### Prerequisites

- Install [Expo Go](https://expo.dev/go) on your device (for quick testing)
- Or set up [EAS Build](https://docs.expo.dev/build/introduction/) for native builds
- The web app must be running and accessible from your device

### Getting Started

```bash
# Install all dependencies (from repo root)
npm install

# Start the Expo dev server
npm run dev:mobile

# or scan the QR code with Expo Go on your phone
```

### Environment Variables (Mobile)

Create `apps/mobile/.env.local`:

```env
EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_IP:3000

# RevenueCat (optional — needed for in-app subscriptions)
EXPO_PUBLIC_REVENUECAT_API_KEY=your_revenuecat_api_key
# EXPO_PUBLIC_REVENUECAT_IOS_KEY=your_ios_key
# EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=your_android_key
```

Replace `YOUR_LOCAL_IP` with your machine's local IP (e.g., `192.168.1.10`).  
Use `http://localhost:3000` only when running a simulator/emulator on the same machine.

### EAS Build (Native Builds)

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo account
eas login

# Build for both platforms
cd apps/mobile
eas build --platform all --profile preview
```

**Required GitHub Actions secret:** `EXPO_TOKEN` — generate at [expo.dev/settings/access-tokens](https://expo.dev/settings/access-tokens).

Update `EXPO_PUBLIC_API_URL` in `apps/mobile/eas.json` for each build profile before production builds.

---

## Monorepo Commands

```bash
# Start all apps in dev mode
npx turbo dev

# Build everything
npx turbo build

# Lint all workspaces
npx turbo lint

# Format all workspaces
npm run format

# Build only the web app
npx turbo build --filter=@simple-expenses/web

# Build only the mobile app
npx turbo build --filter=@simple-expenses/mobile
```

---

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Expo Documentation](https://docs.expo.dev)
- [Expo Router](https://docs.expo.dev/router/introduction)
- [NativeWind](https://www.nativewind.dev)
- [EAS Build](https://docs.expo.dev/build/introduction)
- [Better Auth](https://www.better-auth.com)
- [Prisma](https://www.prisma.io/docs)
- [Turborepo](https://turbo.build/repo/docs)
