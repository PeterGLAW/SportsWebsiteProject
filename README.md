# Docker Guide

This guide covers how to build, run, seed, and deploy the app using Docker.

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running
- The project cloned locally

---

## Project Structure (Docker-related files)

```
.
├── Dockerfile              # Multi-stage build: deps → builder → seeder → runner
├── docker-compose.yaml     # Defines app, db, and seeder services
├── docker-entrypoint.sh    # Runs Prisma migrations then starts Next.js
├── .dockerignore           # Excludes node_modules, .next, .env from build context
├── start.sh                # Builds and starts the app in the background
├── stop.sh                 # Shuts down all containers
└── import-data.sh          # Seeds the database with sample data
```

---

## Step 1 — Configure Environment Variables

Create a `.env` file in the project root. You can copy the example file:

```bash
cp .example_of_env .env
```

Then fill in the values:

```env
# Not used by Docker (overridden by docker-compose), but required for local dev
DATABASE_URL=postgresql://pp2user:pp2password@localhost:5433/pp2db

SALT_ROUNDS=10

# Get from https://www.football-data.org
API_TOKEN=your_football_data_api_token

# Any long random string — used to sign JWTs
JWT_SECRET=your_jwt_secret

# Get from https://huggingface.co/settings/tokens
HUGGING_FACE_TOKEN=your_hugging_face_token

# Required for NextAuth session handling — generate with: openssl rand -base64 32
NEXTAUTH_SECRET=your_nextauth_secret

# Only needed if using Google OAuth login
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

> **Note:** `DATABASE_URL` is automatically overridden by `docker-compose.yaml` to point to the local Postgres container. The value in `.env` is only used when running the app outside Docker.

---

## Step 2 — Build and Start

Run the start script:

```bash
./start.sh
```

This runs `docker compose up -d --build`, which:

1. Builds the Next.js app image (takes ~2 minutes on first run)
2. Starts a Postgres 16 database container
3. Waits for Postgres to be healthy
4. Runs Prisma migrations automatically
5. Starts the Next.js server on port 3000

The app is ready when the following appears in the logs:

```
app-1  | ✓ Ready in 0ms
```

Check logs at any time with:

```bash
docker compose logs -f app
```

Open the app at **http://localhost:3000**

---

## Step 3 — Seed the Database (Optional)

To populate the database with sample users, threads, matches, polls, and reports:

```bash
./import-data.sh
```

This runs all 15 seed scripts in order inside a dedicated container. Run this **once** on a fresh database.

> **Warning:** Running `import-data.sh` on an already-seeded database will cause duplicate-key errors. To re-seed from scratch, wipe the database first (see [Reset](#reset-the-database) below).

---

## Step 4 — Stop the App

```bash
./stop.sh
```

This runs `docker compose down`. The database volume is preserved — all data remains intact.

---

## Day-to-Day Usage

| Task | Command |
|------|---------|
| Start the app | `./start.sh` |
| Stop the app | `./stop.sh` |
| Seed the database | `./import-data.sh` |
| View live logs | `docker compose logs -f` |
| View app logs only | `docker compose logs -f app` |
| Open a shell in the app container | `docker compose exec app sh` |

Once the database has been seeded, you only need `./start.sh` and `./stop.sh` going forward. The data persists between restarts.

---

## Reset the Database

To wipe all data and start fresh:

```bash
docker compose down -v     # removes containers AND the postgres_data volume
./start.sh                 # rebuild and start
./import-data.sh           # re-seed
```

---

## Ports

| Service | Host port | Container port |
|---------|-----------|----------------|
| Next.js app | 3000 | 3000 |
| Postgres | 5433 | 5432 |

> Postgres is mapped to **5433** on the host to avoid conflicting with a locally installed Postgres instance on the default port 5432.

---

## Troubleshooting

**Port 3000 is already in use**

```bash
lsof -ti:3000 | xargs kill -9
./start.sh
```

**App crashes on startup (container keeps restarting)**

The database healthcheck usually handles timing, but if it fails:

```bash
./stop.sh && ./start.sh
```

**Login succeeds but you're shown as a visitor**

This is caused by the `Secure` cookie flag being set on an HTTP connection. Ensure `COOKIE_SECURE` is `"false"` in `docker-compose.yaml` (it is by default). This value must only be set to `"true"` when serving over HTTPS.

**Seed scripts fail with duplicate errors**

The database already has data. Reset and re-seed:

```bash
docker compose down -v && ./start.sh && ./import-data.sh
```

---

## Deploying Online

The following guide uses [Railway](https://railway.app) as an example — it supports Docker deployments directly from a Git repository with minimal configuration. Similar steps apply to Render, Fly.io, or any VPS with Docker installed.

### Option A — Railway (recommended for simplicity)

1. Push your code to a GitHub repository.

2. Sign up at [railway.app](https://railway.app) and create a new project.

3. Click **Deploy from GitHub repo** and select your repository. Railway will detect the `Dockerfile` automatically.

4. Add a **Postgres** plugin from the Railway dashboard. Railway will inject a `DATABASE_URL` environment variable automatically — this overrides the one in your `.env`.

5. Set the following environment variables in the Railway dashboard under **Variables**:

   ```
   JWT_SECRET=your_jwt_secret
   NEXTAUTH_SECRET=your_nextauth_secret
   NEXTAUTH_URL=https://your-railway-app-url.up.railway.app
   SALT_ROUNDS=10
   API_TOKEN=your_football_data_token
   HUGGING_FACE_TOKEN=your_hugging_face_token
   COOKIE_SECURE=true
   GOOGLE_CLIENT_ID=your_google_client_id        # optional
   GOOGLE_CLIENT_SECRET=your_google_client_secret  # optional
   ```

   > Set `COOKIE_SECURE=true` because Railway serves your app over HTTPS.

6. Railway will build and deploy automatically on every push to your main branch.

7. To seed the database after the first deploy, open a terminal session in the Railway dashboard and run:

   ```bash
   node node_modules/prisma/build/index.js db seed
   ```

   Or trigger the individual seed scripts via the Railway shell.

---

### Option B — VPS with Docker installed (e.g. DigitalOcean, AWS EC2)

1. SSH into your server and install Docker and Docker Compose.

2. Clone the repository:
   ```bash
   git clone https://github.com/your-username/your-repo.git
   cd your-repo
   ```

3. Create a `.env` file on the server with all required values, and set:
   ```env
   COOKIE_SECURE=true
   NEXTAUTH_URL=https://yourdomain.com
   ```

4. Set up a reverse proxy (e.g. [Nginx](https://nginx.org) or [Caddy](https://caddyserver.com)) to forward HTTPS traffic on port 443 to the app on port 3000. Caddy handles HTTPS certificates automatically:

   ```
   # Caddyfile
   yourdomain.com {
       reverse_proxy localhost:3000
   }
   ```

5. Start the app:
   ```bash
   ./start.sh
   ./import-data.sh   # first time only
   ```

6. To keep the app running after logout and auto-restart on reboot, create a systemd service or use Docker's `restart: unless-stopped` policy (already set in `docker-compose.yaml`).

---

### Key differences between local and production

| Setting | Local (Docker) | Production |
|---------|---------------|------------|
| `COOKIE_SECURE` | `"false"` | `"true"` |
| `NEXTAUTH_URL` | `http://localhost:3000` | `https://yourdomain.com` |
| `DATABASE_URL` | Set by docker-compose | Set by hosting provider or `.env` |
| HTTPS | Not required | Required |
