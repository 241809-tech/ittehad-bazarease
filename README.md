# ITTEHAD BAZAAREASE

**Deliverable 3 · Full Stack Web Development Lab (CS-301L) · Fall 2026**  
Muhammad Hassan Abbas · 241809 · Air University Islamabad · Individual project

[GitHub](https://github.com/241809-tech/ittehad-bazarease) · [Jira board](https://students-team-veuj1ioi.atlassian.net/jira/software/projects/KAN/boards/2) · [PostgreSQL and Compose checks](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50489232836)

ITTEHAD FASHION at Dhoom Chowk in Kot Addu sells clothing in a market where a customer may check an online price, negotiate in person and pick up a purchase at the counter. This backend ties the actual sale to a size and colour, records who sold it and shows the owner how much stock remains.

A QR scan identifies a variant. Only an explicit cash sale or owner acceptance of a guest order changes stock. Each sale keeps its own cost and price so a later catalogue edit cannot change past profit.

## Run the full stack for the backend demo

Use Node.js 24 and Docker Desktop with Linux containers. In PowerShell, open the folder containing this README.

```powershell
cd backend
node scripts/setup.cjs
cd ..
docker compose --env-file backend/.env up --build
```

The first command generates local passwords once. Compose starts PostgreSQL 17, runs TypeORM migrations, seeds four demo variants and starts NestJS. Visit [Swagger](http://localhost:3100/docs/) or [health](http://localhost:3100/health). The owner uses `owner@example.test` and the worker uses `worker@example.test`. Read OWNER_PASSWORD and WORKER_PASSWORD in your private backend/.env. Never commit that file.

## Windows demo without Docker

From the project root use the following commands with Node.js 24.

```powershell
cd backend
npm.cmd ci
npm.cmd run setup
npm.cmd run demo
```

This path runs the same SQL on persistent embedded PostgreSQL via PGlite. Use a single process and stop it with Ctrl+C before running setup or migrations again. The full server configuration uses TypeORM, PostgreSQL and separate database connections. See [setup](docs/SETUP_GUIDE.md) for standalone PostgreSQL, Swagger assets and tests.

## Source map

| Location | Responsibility |
| --- | --- |
| backend/src | NestJS modules, REST controllers, services, guards, DTOs and reports |
| backend/server | PostgreSQL DataSource, TypeORM EntitySchema definitions and migration class |
| backend/migrations | Shared relational schema and integrity rules |
| backend/qr | Local QR encoder by Kazuhiko Arase from qrcode-terminal, with license |
| backend/test | Jest, Supertest, failure injection and load exercise |
| backend/public and postman | Static OpenAPI 3, Swagger UI entry point and Postman requests |
| .github/workflows | PostgreSQL tests, Compose health checks and backup drill |

## Scope and evidence

[Deliverable 3 checklist](docs/DELIVERABLE_3_CHECKLIST.md) and [verification report](docs/TEST_REPORT.md) cover the backend, recovered data and all 26 tests.

The API exposes 48 operations. Guest checkout, staff permissions, product photos, printable labels, manual payments, reconciliation and reporting are implemented. The React interface, merchant approval and production hosting are separate milestones. SadaPay is disabled. WhatsApp needs a configured shop number. Demo data and test credentials are for development only.

[API reference](docs/API_DOCUMENTATION.md) · [Demo](docs/DEMO_GUIDE.md) · [Database](docs/DATABASE_GUIDE.md) · [Tests](docs/TEST_REPORT.md) · [Requirements](docs/REQUIREMENTS_TRACEABILITY.md) · [Git workflow](docs/GITHUB_WORKFLOW.md)
