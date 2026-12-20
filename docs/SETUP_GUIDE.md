# Running the demo

Open the extracted root folder in VS Code. Run the README commands in a PowerShell terminal. Use Node.js 24. An initial package installation needs internet access or an npm cache. Use one of the three database configurations at a time.

## Docker Compose

Run `node setup.cjs` from the project root, then `docker compose up --build -d`. Open http://localhost:8080 and use /staff to sign in with owner@example.test or worker@example.test and the corresponding OWNER_PASSWORD or WORKER_PASSWORD from backend/.env. Keep the generated passwords private. The database is private to the Compose network. The API binds to 127.0.0.1 on port 3100. The default configuration uses randomly generated hexadecimal credentials. Keep that .env when reusing a database volume.

Use `docker compose --env-file backend/.env ps` to check health and `docker compose --env-file backend/.env down` to stop. Preserve the named volumes.

## Standalone PostgreSQL

Create a dedicated login in PostgreSQL with permission to create tables in its own database. Create ittehad_bazaarease with this login as owner. With PostgreSQL client tools on PATH, an example using your configured PostgreSQL administrator is `createdb -U postgres -O retail ittehad_bazaarease` after creating the retail role.

In backend, run `npm.cmd ci`, `npm.cmd run setup` and `npm.cmd run server:install`. In backend/.env set DATABASE_URL to a local connection URI such as `postgresql://retail:<encoded-password>@localhost:5432/ittehad_bazaarease`. Use your own URL-encoded password. DATABASE_URL selects the TypeORM adapter. Then run the following in backend.

```powershell
npm.cmd run migration:run
npm.cmd run seed
npm.cmd start
```

## Embedded demo

Leave DATABASE_URL blank and DB_MODE set to embedded. In backend run `npm.cmd ci`, `npm.cmd run setup` and `npm.cmd run demo`. The PostgreSQL files live in backend/data/pg. Run `npm.cmd start` to restart or `npm.cmd run start:dev` after source edits. Swagger UI uses the local server package if installed, otherwise a versioned CDN. The route list, OpenAPI JSON and Postman collection remain available offline. Run `npm.cmd run server:install` once for local Swagger assets.

## Frontend development

With the API listening at 3100, open frontend and run `npm.cmd ci`, `npm.cmd test`, `npm.cmd run build` and `npm.cmd run dev`. Vite proxies /api to the local API. VITE_API_URL can override the API base during a build. Never put secrets in Vite variables. Use the full Docker profile for the assessed demonstration.

## Local settings and verification

The setup script leaves an existing .env untouched. Keep JWT_SECRET at least 32 random characters and each generated password between 12 and 72 bytes. SHOP_WHATSAPP accepts an international number in digits only. Leave it empty to disable WhatsApp. CORS_ORIGIN selects the React origin. For Compose keep PORT=3100. A 401 after a restart can mean the session expired or was revoked. Reauthenticate with the original seeded credentials.

Run `npm.cmd run lint`, `npm.cmd run format:check` and `npm.cmd test` inside backend. Without TEST_DATABASE_URL, tests create a new local test directory. For PostgreSQL provide a fresh empty database URI ending in _test through TEST_DATABASE_URL and install the server packages. Tests write fixtures, create triggers and deliberately cause errors, so always keep the test database separate. Tests must never use a live shop database.
